import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { and, eq } from "drizzle-orm";
import * as schema from "../db/schema";
import type { AppEnv } from "../env";
import { requireOrgRole } from "../org-role";
import { SLUG_RE, RESERVED_SLUGS, uid, isValidHttpUrl, normalizeUrl } from "../util";
import { jsonBodyLimit } from "../body-limit";
import type { BioItem, BioPageDTO, OrgTrackingDTO } from "@/shared/types";
import { recordAdminAction } from "../audit";
import { appLog } from "../app-log";

export const bioRoutes = new Hono<AppEnv>();
bioRoutes.use("*", jsonBodyLimit());

function toDTO(row: typeof schema.bioPages.$inferSelect): BioPageDTO {
  let items: BioItem[] = [];
  try {
    const parsed: unknown = JSON.parse(row.itemsJson);
    if (Array.isArray(parsed)) {
      // SAFETY: itemsJson só é escrito pela API depois de validateBio.
      items = parsed as BioItem[];
    }
  } catch {
    items = [];
  }
  return {
    id: row.id,
    orgId: row.orgId,
    slug: row.slug,
    title: row.title,
    description: row.description,
    avatarUrl: row.avatarUrl,
    theme: row.theme,
    items,
    categoryId: row.categoryId,
    updatedAt: row.updatedAt,
  };
}

interface BioInput {
  slug?: string;
  title?: string;
  description?: string;
  avatarUrl?: string;
  theme?: string;
  items?: BioItem[];
  categoryId?: string | null;
}

function validateBio(body: BioInput): void {
  if (body.slug !== undefined) {
    if (!SLUG_RE.test(body.slug) || RESERVED_SLUGS.has(body.slug.toLowerCase()))
      throw new HTTPException(400, { message: "Endereço da página inválido ou reservado" });
  }
  for (const item of body.items ?? []) {
    if (!item.label?.trim() || !isValidHttpUrl(normalizeUrl(item.url ?? "")))
      throw new HTTPException(400, { message: "Cada botão precisa de texto e URL válida" });
  }
  if ((body.items?.length ?? 0) > 30)
    throw new HTTPException(400, { message: "Máximo de 30 botões na página" });
}

bioRoutes.get("/", requireOrgRole("viewer"), async (c) => {
  const orgId = c.req.param("orgId")!;
  const rows = await c.var.db
    .select()
    .from(schema.bioPages)
    .where(eq(schema.bioPages.orgId, orgId));
  return c.json(rows.map(toDTO));
});

bioRoutes.post("/", requireOrgRole("member"), async (c) => {
  const orgId = c.req.param("orgId")!;
  const body = await c.req.json<BioInput>();
  validateBio(body);
  const now = Date.now();
  const row = {
    id: uid(),
    orgId,
    slug: (body.slug ?? "").toLowerCase(),
    title: body.title ?? "",
    description: body.description ?? "",
    avatarUrl: body.avatarUrl ?? "",
    theme: body.theme ?? "primire",
    itemsJson: JSON.stringify(body.items ?? []),
    categoryId: body.categoryId ?? null,
    createdAt: now,
    updatedAt: now,
  };
  try {
    await c.var.db.insert(schema.bioPages).values(row);
  } catch {
    throw new HTTPException(409, { message: "Esse endereço de página já está em uso" });
  }
  c.executionCtx.waitUntil(
    recordAdminAction(c.env, {
      actorUserId: c.var.user!.id,
      action: "bio.save",
      targetType: "bio",
      targetId: row.id,
      orgId,
      detail: { slug: row.slug },
    }),
  );
  return c.json(toDTO(row), 201);
});

bioRoutes.patch("/:bioId", requireOrgRole("member"), async (c) => {
  const orgId = c.req.param("orgId")!;
  const body = await c.req.json<BioInput>();
  validateBio(body);
  const patch: Partial<typeof schema.bioPages.$inferInsert> = { updatedAt: Date.now() };
  if (body.slug !== undefined) patch.slug = body.slug.toLowerCase();
  if (body.title !== undefined) patch.title = body.title;
  if (body.description !== undefined) patch.description = body.description;
  if (body.avatarUrl !== undefined) patch.avatarUrl = body.avatarUrl;
  if (body.theme !== undefined) patch.theme = body.theme;
  if (body.items !== undefined) patch.itemsJson = JSON.stringify(body.items);
  if (body.categoryId !== undefined) patch.categoryId = body.categoryId;
  try {
    await c.var.db
      .update(schema.bioPages)
      .set(patch)
      .where(and(eq(schema.bioPages.id, c.req.param("bioId")), eq(schema.bioPages.orgId, orgId)));
  } catch {
    throw new HTTPException(409, { message: "Esse endereço de página já está em uso" });
  }
  const rows = await c.var.db
    .select()
    .from(schema.bioPages)
    .where(and(eq(schema.bioPages.id, c.req.param("bioId")), eq(schema.bioPages.orgId, orgId)));
  if (!rows[0]) throw new HTTPException(404, { message: "Página não encontrada" });
  c.executionCtx.waitUntil(
    recordAdminAction(c.env, {
      actorUserId: c.var.user!.id,
      action: "bio.save",
      targetType: "bio",
      targetId: rows[0].id,
      orgId,
      detail: { slug: rows[0].slug },
    }),
  );
  return c.json(toDTO(rows[0]));
});

bioRoutes.delete("/:bioId", requireOrgRole("member"), async (c) => {
  const orgId = c.req.param("orgId")!;
  c.executionCtx.waitUntil(
    recordAdminAction(c.env, {
      actorUserId: c.var.user!.id,
      action: "bio.delete",
      targetType: "bio",
      targetId: c.req.param("bioId"),
      orgId,
    }),
  );
  await c.var.db
    .delete(schema.bioPages)
    .where(and(eq(schema.bioPages.id, c.req.param("bioId")), eq(schema.bioPages.orgId, orgId)));
  return c.json({ ok: true });
});

// Pixel Meta/Google + webhook da organização.
export const trackingRoutes = new Hono<AppEnv>();
trackingRoutes.use("*", jsonBodyLimit());

trackingRoutes.get("/", requireOrgRole("viewer"), async (c) => {
  const orgId = c.req.param("orgId")!;
  const rows = await c.var.db
    .select({
      metaPixelId: schema.orgs.metaPixelId,
      googleTagId: schema.orgs.googleTagId,
      webhookUrl: schema.orgs.webhookUrl,
      webhookSecret: schema.orgs.webhookSecret,
      pixelCategoryId: schema.orgs.pixelCategoryId,
      webhookCategoryId: schema.orgs.webhookCategoryId,
    })
    .from(schema.orgs)
    .where(eq(schema.orgs.id, orgId));
  const org = rows[0];
  if (!org) throw new HTTPException(404, { message: "Organização não encontrada" });
  const dto: OrgTrackingDTO = {
    metaPixelId: org.metaPixelId,
    googleTagId: org.googleTagId,
    webhookUrl: org.webhookUrl,
    hasWebhookSecret: org.webhookSecret !== "",
    pixelCategoryId: org.pixelCategoryId,
    webhookCategoryId: org.webhookCategoryId,
  };
  return c.json(dto);
});

trackingRoutes.patch("/", requireOrgRole("admin"), async (c) => {
  const orgId = c.req.param("orgId")!;
  const body = await c.req.json<{
    metaPixelId?: string;
    googleTagId?: string;
    webhookUrl?: string;
    webhookSecret?: string;
    pixelCategoryId?: string | null;
    webhookCategoryId?: string | null;
  }>();
  if (body.webhookUrl && !isValidHttpUrl(normalizeUrl(body.webhookUrl)))
    throw new HTTPException(400, { message: "URL do webhook inválida" });
  const patch: Partial<typeof schema.orgs.$inferInsert> = {};
  if (body.metaPixelId !== undefined) patch.metaPixelId = body.metaPixelId.trim();
  if (body.googleTagId !== undefined) patch.googleTagId = body.googleTagId.trim();
  if (body.webhookUrl !== undefined) patch.webhookUrl = body.webhookUrl.trim();
  if (body.webhookSecret !== undefined) patch.webhookSecret = body.webhookSecret.trim();
  if (body.pixelCategoryId !== undefined) patch.pixelCategoryId = body.pixelCategoryId;
  if (body.webhookCategoryId !== undefined) patch.webhookCategoryId = body.webhookCategoryId;
  await c.var.db.update(schema.orgs).set(patch).where(eq(schema.orgs.id, orgId));
  // Pixel mora no valor KV de cada link: republica os links da organização.
  const { republishOrgLinks } = await import("../storage");
  await republishOrgLinks(c.env, c.var.db, orgId);
  c.executionCtx.waitUntil(
    recordAdminAction(c.env, {
      actorUserId: c.var.user!.id,
      action: "tracking.update",
      targetType: "org",
      targetId: orgId,
      orgId,
      detail: {
        pixel: Boolean(patch.metaPixelId || patch.googleTagId),
        webhook: Boolean(patch.webhookUrl),
      },
    }),
  );
  return c.json({ ok: true });
});

trackingRoutes.post("/test-webhook", requireOrgRole("admin"), async (c) => {
  const orgId = c.req.param("orgId")!;
  const rows = await c.var.db
    .select({ webhookUrl: schema.orgs.webhookUrl, webhookSecret: schema.orgs.webhookSecret })
    .from(schema.orgs)
    .where(eq(schema.orgs.id, orgId));
  const org = rows[0];
  if (!org?.webhookUrl)
    throw new HTTPException(400, { message: "Salve a URL do webhook antes de testar" });
  const body = JSON.stringify({ evento: "teste", em: new Date().toISOString() });
  const headers = new Headers({ "content-type": "application/json" });
  if (org.webhookSecret) {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(org.webhookSecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
    headers.set(
      "x-elilink-assinatura",
      [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join(""),
    );
  }
  try {
    const res = await fetch(org.webhookUrl, { method: "POST", headers, body });
    c.executionCtx.waitUntil(
      appLog(
        c.env,
        res.ok ? "info" : "aviso",
        "webhook.teste",
        `Teste de webhook respondeu ${res.status}`,
        orgId,
        c.var.user!.id,
      ),
    );
    return c.json({ ok: res.ok, status: res.status });
  } catch {
    c.executionCtx.waitUntil(
      appLog(
        c.env,
        "erro",
        "webhook.teste",
        "Teste de webhook não respondeu",
        orgId,
        c.var.user!.id,
      ),
    );
    return c.json({ ok: false, status: 0 });
  }
});

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Página pública link-na-bio, renderizada no servidor (rápida, sem JS). */
export async function publicBioPage(
  db: AppEnv["Variables"]["db"],
  slug: string,
): Promise<Response | null> {
  const rows = await db
    .select()
    .from(schema.bioPages)
    .where(eq(schema.bioPages.slug, slug.toLowerCase()))
    .limit(1);
  const page = rows[0];
  if (!page) return null;
  const dto = toDTO(page);
  const dark = dto.theme === "escuro";
  const bg = dark ? "#0f1713" : "#eef2ec";
  const card = dark ? "#17211b" : "#ffffff";
  const text = dark ? "#edf4ee" : "#1a2b22";
  const muted = dark ? "#bccabd" : "#43584b";
  const accent = dark ? "#f0916a" : "#a63d22";
  const buttons = dto.items
    .map(
      (item) =>
        `<a href="${esc(item.url)}" rel="noopener"><span>${esc(item.icon || "🔗")}</span>${esc(item.label)}</a>`,
    )
    .join("");
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(dto.title || dto.slug)} · EliLink</title><meta name="description" content="${esc(dto.description)}"><meta property="og:title" content="${esc(dto.title || dto.slug)}"><meta property="og:description" content="${esc(dto.description)}">${dto.avatarUrl ? `<meta property="og:image" content="${esc(dto.avatarUrl)}">` : ""}<style>body{font-family:system-ui,sans-serif;background:${bg};color:${text};margin:0;padding:2rem 1rem;display:flex;justify-content:center}main{width:100%;max-width:480px;text-align:center}img.avatar{width:96px;height:96px;border-radius:50%;object-fit:cover;border:3px solid ${accent}}h1{font-size:1.5rem;margin:.75rem 0 .25rem}p{color:${muted};margin:.25rem 0 1.5rem}a{display:flex;align-items:center;gap:.75rem;background:${card};color:${text};text-decoration:none;font-weight:600;padding:1rem 1.25rem;border-radius:14px;margin:.6rem 0;box-shadow:0 4px 16px rgb(0 0 0/.08);transition:transform .15s}a:hover{transform:translateY(-2px)}footer{margin-top:2rem;font-size:.8rem;color:${muted}}</style></head><body><main>${dto.avatarUrl ? `<img class="avatar" src="${esc(dto.avatarUrl)}" alt="">` : ""}<h1>${esc(dto.title || dto.slug)}</h1><p>${esc(dto.description)}</p>${buttons}<footer>Feito com EliLink</footer></main></body></html>`;
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=60" },
  });
}

// Modelos de link da organização: CRUD completo.
export const templateRoutes = new Hono<AppEnv>();
templateRoutes.use("*", jsonBodyLimit());

interface TemplateInput {
  name?: string;
  destination?: string;
  title?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  categoryId?: string | null;
}

templateRoutes.get("/", requireOrgRole("viewer"), async (c) => {
  const rows = await c.var.db
    .select()
    .from(schema.linkTemplates)
    .where(eq(schema.linkTemplates.orgId, c.req.param("orgId")!));
  return c.json(rows);
});

templateRoutes.post("/", requireOrgRole("member"), async (c) => {
  const orgId = c.req.param("orgId")!;
  const body = await c.req.json<TemplateInput>();
  if (!body.name?.trim()) throw new HTTPException(400, { message: "Dê um nome ao modelo" });
  const now = Date.now();
  const row = {
    id: uid(),
    orgId,
    name: body.name.trim(),
    destination: body.destination ?? "",
    title: body.title ?? "",
    utmSource: body.utmSource ?? "",
    utmMedium: body.utmMedium ?? "",
    utmCampaign: body.utmCampaign ?? "",
    categoryId: body.categoryId ?? null,
    createdBy: c.var.user!.id,
    createdAt: now,
    updatedAt: now,
  };
  await c.var.db.insert(schema.linkTemplates).values(row);
  c.executionCtx.waitUntil(
    recordAdminAction(c.env, {
      actorUserId: c.var.user!.id,
      action: "template.save",
      targetType: "template",
      targetId: row.id,
      orgId,
      detail: { nome: row.name },
    }),
  );
  return c.json(row, 201);
});

templateRoutes.patch("/:templateId", requireOrgRole("member"), async (c) => {
  const orgId = c.req.param("orgId")!;
  const body = await c.req.json<TemplateInput>();
  const patch: Partial<typeof schema.linkTemplates.$inferInsert> = { updatedAt: Date.now() };
  if (body.name !== undefined) patch.name = body.name.trim();
  if (body.destination !== undefined) patch.destination = body.destination;
  if (body.title !== undefined) patch.title = body.title;
  if (body.utmSource !== undefined) patch.utmSource = body.utmSource;
  if (body.utmMedium !== undefined) patch.utmMedium = body.utmMedium;
  if (body.utmCampaign !== undefined) patch.utmCampaign = body.utmCampaign;
  if (body.categoryId !== undefined) patch.categoryId = body.categoryId;
  await c.var.db
    .update(schema.linkTemplates)
    .set(patch)
    .where(
      and(
        eq(schema.linkTemplates.id, c.req.param("templateId")),
        eq(schema.linkTemplates.orgId, orgId),
      ),
    );
  const rows = await c.var.db
    .select()
    .from(schema.linkTemplates)
    .where(eq(schema.linkTemplates.id, c.req.param("templateId")));
  if (!rows[0]) throw new HTTPException(404, { message: "Modelo não encontrado" });
  c.executionCtx.waitUntil(
    recordAdminAction(c.env, {
      actorUserId: c.var.user!.id,
      action: "template.save",
      targetType: "template",
      targetId: rows[0].id,
      orgId,
      detail: { nome: rows[0].name },
    }),
  );
  return c.json(rows[0]);
});

templateRoutes.delete("/:templateId", requireOrgRole("member"), async (c) => {
  c.executionCtx.waitUntil(
    recordAdminAction(c.env, {
      actorUserId: c.var.user!.id,
      action: "template.delete",
      targetType: "template",
      targetId: c.req.param("templateId"),
      orgId: c.req.param("orgId")!,
    }),
  );
  await c.var.db
    .delete(schema.linkTemplates)
    .where(
      and(
        eq(schema.linkTemplates.id, c.req.param("templateId")),
        eq(schema.linkTemplates.orgId, c.req.param("orgId")!),
      ),
    );
  return c.json({ ok: true });
});

// Histórico da organização: quem fez o quê, com paginação e filtro.
export const historyRoutes = new Hono<AppEnv>();

historyRoutes.get("/", requireOrgRole("viewer"), async (c) => {
  const orgId = c.req.param("orgId")!;
  const action = c.req.query("action");
  const page = Math.max(0, parseInt(c.req.query("page") ?? "0", 10) || 0);
  const pageSize = Math.min(100, Math.max(1, parseInt(c.req.query("pageSize") ?? "20", 10) || 20));
  const { desc } = await import("drizzle-orm");
  const rows = await c.var.db
    .select({
      id: schema.adminActions.id,
      actorEmail: schema.user.email,
      actorName: schema.user.name,
      action: schema.adminActions.action,
      targetType: schema.adminActions.targetType,
      targetId: schema.adminActions.targetId,
      detail: schema.adminActions.detail,
      createdAt: schema.adminActions.createdAt,
    })
    .from(schema.adminActions)
    .leftJoin(schema.user, eq(schema.user.id, schema.adminActions.actorUserId))
    .where(
      and(
        eq(schema.adminActions.orgId, orgId),
        action ? eq(schema.adminActions.action, action) : undefined,
      ),
    )
    .orderBy(desc(schema.adminActions.createdAt))
    .limit(pageSize)
    .offset(page * pageSize);
  return c.json(rows);
});
