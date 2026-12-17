import { Hono } from "hono";
import { lookup } from "../../shared/lookup";
import { HTTPException } from "hono/http-exception";
import { bodyLimit } from "hono/body-limit";
import type { AppEnv, DB } from "../env";
import { orgPresentAndNotDeleting, requireOrgRole, orgRole } from "../org-role";
import { orgPlan } from "../plan";
import { uid, qrLogoUrl, QR_LOGO_FILE_RE } from "../util";
import { QR_LOGO_MAX_BYTES } from "@/shared/types";

// Gated to org members: QR previews and downloads bake the image in client-side,
// so nothing else ever fetches a logo.
export const qrLogoRoutes = new Hono<AppEnv>();

// Coarse, cheap ceiling so an oversized upload is rejected before the handler
// runs (#19). The real limit is QR_LOGO_MAX_BYTES, enforced below.
qrLogoRoutes.use(
  "*",
  bodyLimit({
    maxSize: QR_LOGO_MAX_BYTES + 4096,
    onError: (c) => c.json({ message: "Arquivo grande demais" }, 413),
  }),
);

const EXT_BY_TYPE = {
  "image/webp": "webp",
  "image/svg+xml": "svg",
} satisfies Record<string, string>;

function isWebp(body: ArrayBuffer) {
  const bytes = new Uint8Array(body);
  return (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  );
}

function isSvg(body: ArrayBuffer) {
  const text = new TextDecoder().decode(body);
  return /^\s*(?:<\?xml[^>]*\?>\s*)?<svg(?:\s|>)/i.test(text);
}

function validateQrLogoBody(type: string, body: ArrayBuffer): string {
  const ext = lookup(EXT_BY_TYPE, type);
  if (!ext)
    throw new HTTPException(400, {
      message: "A logo precisa ser WebP comprimido ou SVG",
    });
  if (!body.byteLength) throw new HTTPException(400, { message: "Arquivo vazio" });
  if ((type === "image/webp" && !isWebp(body)) || (type === "image/svg+xml" && !isSvg(body)))
    throw new HTTPException(400, { message: "O arquivo do logo não corresponde ao formato dele" });
  if (body.byteLength > QR_LOGO_MAX_BYTES)
    throw new HTTPException(400, { message: "Logo grande demais (máximo 256 KB)" });
  return ext;
}

const QR_LOGO_UNSAVED_HEADROOM = 100;

/** Most logo objects one org may keep in R2 (#18). Each upload is a new object, so without it a looping member wrote objects until the daily sweep. */
export function qrLogoCap(limits: { links: number }): number {
  return limits.links + 1 + QR_LOGO_UNSAVED_HEADROOM;
}

async function qrLogoCapReached(bucket: R2Bucket, orgId: string, cap: number): Promise<boolean> {
  let seen = 0;
  let cursor: string | undefined;
  for (;;) {
    const page = await bucket.list({ prefix: `${orgId}/`, cursor, limit: 1000 });
    seen += page.objects.length;
    if (seen >= cap) return true;
    if (!page.truncated) return false;
    cursor = page.cursor;
  }
}

/** If teardown won the race with the middleware's state read, remove the new object. */
export async function putQrLogoIfOrgWritable(
  db: DB,
  bucket: R2Bucket,
  orgId: string,
  key: string,
  body: ArrayBuffer,
  contentType: string,
): Promise<boolean> {
  await bucket.put(key, body, { httpMetadata: { contentType } });
  if (await orgPresentAndNotDeleting(db, orgId)) return true;
  await bucket.delete(key);
  return false;
}

// Without R2 (this fork), logos up to QR_LOGO_MAX_BYTES live in KV under
// qrlogo:{orgId}/{file}; the URL shape is the same either way.
const kvLogoKey = (orgId: string, file: string) => `qrlogo:${orgId}/${file}`;

qrLogoRoutes.post("/", requireOrgRole("member"), async (c) => {
  const { limits } = await orgPlan(c.var.db, c.req.param("orgId")!);
  if (!limits.qrCustom)
    throw new HTTPException(402, {
      message: "Personalizar o QR code precisa de um plano pago",
    });

  const type = c.req.header("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
  const body = await c.req.arrayBuffer();
  const ext = validateQrLogoBody(type, body);

  const orgId = c.req.param("orgId")!;
  // Concurrent uploads can each see room for one more, so the cap can be
  // passed by the few the qr_upload rate limit lets through at once, and no further.
  if (c.env.MEDIA && (await qrLogoCapReached(c.env.MEDIA, orgId, qrLogoCap(limits))))
    throw new HTTPException(429, {
      message: "Esta organização já tem logos demais guardadas. Tente amanhã",
    });

  const file = `${uid()}.${ext}`;
  if (!c.env.MEDIA) {
    const existing = await c.env.LINKS.list({ prefix: `qrlogo:${orgId}/`, limit: 1000 });
    if (existing.keys.length >= qrLogoCap(limits))
      throw new HTTPException(429, {
        message: "Esta organização já tem logos demais guardadas. Tente amanhã",
      });
    await c.env.LINKS.put(kvLogoKey(orgId, file), body, { metadata: { contentType: type } });
    if (!(await orgPresentAndNotDeleting(c.var.db, orgId))) {
      await c.env.LINKS.delete(kvLogoKey(orgId, file));
      throw new HTTPException(409, { message: "A organização está sendo apagada" });
    }
    return c.json({ url: qrLogoUrl(orgId, file) }, 201);
  }
  const key = `${orgId}/${file}`;
  const stored = await putQrLogoIfOrgWritable(c.var.db, c.env.MEDIA, orgId, key, body, type);
  if (!stored) throw new HTTPException(409, { message: "A organização está sendo apagada" });
  return c.json({ url: qrLogoUrl(orgId, file) }, 201);
});

// Immutable (a new upload gets a new key); `private` keeps them out of shared caches.
// The CSP header stops an SVG logo running scripts if its URL is opened directly.
// Unauthorized access returns 404 so the URL leaks nothing.
qrLogoRoutes.get("/:file", async (c) => {
  const log = c.get("log");
  const file = c.req.param("file");
  log.set({ orgId: c.req.param("orgId"), file });
  if (!QR_LOGO_FILE_RE.test(file)) throw new HTTPException(404, { message: "Não encontrado" });

  const user = c.var.user;
  if (!user) throw new HTTPException(404, { message: "Não encontrado" });
  const orgId = c.req.param("orgId")!;
  const role = await orgRole(c.var.db, user, orgId);
  if (!role) throw new HTTPException(404, { message: "Não encontrado" });

  const headers = new Headers();
  headers.set("cache-control", "private, max-age=31536000, immutable");
  headers.set("x-content-type-options", "nosniff");
  headers.set(
    "content-security-policy",
    "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:",
  );
  if (!c.env.MEDIA) {
    const { value, metadata } = await c.env.LINKS.getWithMetadata<{ contentType?: string }>(
      kvLogoKey(orgId, file),
      "arrayBuffer",
    );
    if (!value) throw new HTTPException(404, { message: "Não encontrado" });
    headers.set("content-type", metadata?.contentType ?? "application/octet-stream");
    return new Response(value, { headers });
  }
  const obj = await c.env.MEDIA.get(`${orgId}/${file}`);
  if (!obj) throw new HTTPException(404, { message: "Não encontrado" });
  obj.writeHttpMetadata(headers);
  headers.set("etag", obj.httpEtag);
  return new Response(obj.body, { headers });
});
