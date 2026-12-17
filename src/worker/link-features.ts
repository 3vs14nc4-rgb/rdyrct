import { eq, isNull, lt, or, asc } from "drizzle-orm";
import * as schema from "./db/schema";
import type { DB, Env } from "./env";
import { appLog } from "./app-log";

// Recursos do link: senha, destino por aparelho/país, teste A/B, prévia
// social, pixel, webhook e saúde do destino. Funções puras testáveis.

const enc = new TextEncoder();

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Hash com sal por link: "sal:hash". Nunca guarda a senha em claro. */
export async function hashLinkPassword(linkId: string, password: string): Promise<string> {
  const salt = linkId.slice(0, 16);
  return `${salt}:${await sha256Hex(`${salt}:${password}`)}`;
}

export async function verifyLinkPassword(stored: string, password: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  return (await sha256Hex(`${salt}:${password}`)) === hash;
}

/** Token do cookie de desbloqueio: HMAC simples do hash guardado. */
export async function unlockToken(storedHash: string): Promise<string> {
  return (await sha256Hex(`unlock:${storedHash}`)).slice(0, 40);
}

export interface DestinationRules {
  url: string;
  androidUrl?: string;
  iosUrl?: string;
  countryRules?: string;
  abUrl?: string;
  abSplit?: number;
}

export function parseCountryRules(raw: string | undefined): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of (raw ?? "").split("\n")) {
    const [code, ...rest] = line.split("=");
    const url = rest.join("=").trim();
    const cc = (code ?? "").trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(cc) && url) map.set(cc, url);
  }
  return map;
}

export function deviceOf(userAgent: string): "android" | "ios" | "outro" {
  if (/android/i.test(userAgent)) return "android";
  if (/iphone|ipad|ipod/i.test(userAgent)) return "ios";
  return "outro";
}

/** Escolhe o destino: país > aparelho > teste A/B > principal. */
export interface PickedDestination {
  url: string;
  variant: string;
}

export function pickDestination(
  rules: DestinationRules,
  ctx: { userAgent: string; country: string; random: number },
): PickedDestination {
  const byCountry = parseCountryRules(rules.countryRules).get(ctx.country.toUpperCase());
  if (byCountry) return { url: byCountry, variant: "pais" };
  const device = deviceOf(ctx.userAgent);
  if (device === "android" && rules.androidUrl)
    return { url: rules.androidUrl, variant: "android" };
  if (device === "ios" && rules.iosUrl) return { url: rules.iosUrl, variant: "ios" };
  if (rules.abUrl) {
    const split = Math.min(95, Math.max(5, rules.abSplit ?? 50));
    return ctx.random * 100 < split
      ? { url: rules.url, variant: "a" }
      : { url: rules.abUrl, variant: "b" };
  }
  return { url: rules.url, variant: "" };
}

const BOT_RE =
  /facebookexternalhit|whatsapp|twitterbot|telegrambot|linkedinbot|slackbot|discordbot|googlebot|bingbot|pinterest|skypeuripreview/i;

export function isSocialCrawler(userAgent: string): boolean {
  return BOT_RE.test(userAgent);
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const PAGE_STYLE = `body{font-family:system-ui,sans-serif;background:#eef2ec;color:#1a2b22;display:grid;place-items:center;min-height:100dvh;margin:0;padding:1rem}main{background:#fff;border:1px solid #c9d4c6;border-radius:16px;padding:2rem;max-width:380px;width:100%;box-shadow:0 12px 32px rgb(26 43 34/.12)}h1{font-size:1.25rem;margin:0 0 .5rem}p{color:#43584b;font-size:.9rem}input{width:100%;box-sizing:border-box;padding:.7rem;border:1px solid #c9d4c6;border-radius:10px;margin:.75rem 0}button{width:100%;padding:.75rem;border:0;border-radius:10px;background:#a63d22;color:#fff;font-weight:600;cursor:pointer}.erro{color:#b4233a}`;

/** Página que pede a senha do link (PT-BR, cores do EliLink). */
export function passwordPage(slug: string, error = false): Response {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Link protegido · EliLink</title><style>${PAGE_STYLE}</style></head><body><main><h1>🔒 Link protegido</h1><p>Este link pede uma senha para abrir.</p>${error ? '<p class="erro">Senha errada. Tente de novo.</p>' : ""}<form method="post" action="/${esc(slug)}"><input type="password" name="senha" placeholder="Senha" required autofocus autocomplete="current-password"><button type="submit">Abrir link</button></form></main></body></html>`;
  return new Response(html, {
    status: error ? 401 : 200,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

/** Página simples de estado: expirado, limite atingido etc. */
export function statePage(title: string, message: string, status = 410): Response {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · EliLink</title><style>${PAGE_STYLE}</style></head><body><main><h1>${esc(title)}</h1><p>${esc(message)}</p></main></body></html>`;
  return new Response(html, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

/** Prévia social (Open Graph) pro robô do WhatsApp/Instagram/Facebook. */
export function ogPage(opts: {
  title: string;
  description: string;
  image: string;
  url: string;
}): Response {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(opts.title)}</title><meta property="og:type" content="website"><meta property="og:title" content="${esc(opts.title)}"><meta property="og:description" content="${esc(opts.description)}">${opts.image ? `<meta property="og:image" content="${esc(opts.image)}">` : ""}<meta property="og:url" content="${esc(opts.url)}"><meta name="twitter:card" content="summary_large_image"><meta http-equiv="refresh" content="0;url=${esc(opts.url)}"></head><body><a href="${esc(opts.url)}">${esc(opts.title)}</a></body></html>`;
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}

/** Intersticial do pixel: dispara Meta/Google e segue pro destino. */
export function pixelPage(opts: {
  url: string;
  metaPixelId?: string;
  googleTagId?: string;
}): Response {
  const meta = opts.metaPixelId
    ? `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${esc(opts.metaPixelId)}');fbq('track','PageView');`
    : "";
  const google = opts.googleTagId
    ? `var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${esc(opts.googleTagId)}';document.head.appendChild(s);window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${esc(opts.googleTagId)}');`
    : "";
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Redirecionando… · EliLink</title><style>${PAGE_STYLE}</style><script>${meta}${google}setTimeout(function(){location.replace(${JSON.stringify(opts.url)})},450);</script></head><body><main><h1>Redirecionando…</h1><p>Se não abrir sozinho, <a href="${esc(opts.url)}">toque aqui</a>.</p></main></body></html>`;
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

/** Webhook de clique: POST assinado (HMAC-SHA256 no cabeçalho). */
export async function dispatchWebhook(
  env: Env,
  db: DB,
  hit: { orgId: string; linkId: string; url: string },
  ctx: { country: string; device: string; referrer: string; variant: string },
): Promise<void> {
  if (!hit.orgId) return;
  const rows = await db
    .select({ webhookUrl: schema.orgs.webhookUrl, webhookSecret: schema.orgs.webhookSecret })
    .from(schema.orgs)
    .where(eq(schema.orgs.id, hit.orgId))
    .limit(1);
  const org = rows[0];
  if (!org?.webhookUrl) return;
  const body = JSON.stringify({
    evento: "clique",
    linkId: hit.linkId,
    destino: hit.url,
    pais: ctx.country,
    aparelho: ctx.device,
    origem: ctx.referrer,
    variante: ctx.variant,
    em: new Date().toISOString(),
  });
  const headers = new Headers({ "content-type": "application/json" });
  if (org.webhookSecret) {
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(org.webhookSecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(body));
    headers.set(
      "x-elilink-assinatura",
      [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join(""),
    );
  }
  try {
    const res = await fetch(org.webhookUrl, { method: "POST", headers, body });
    if (!res.ok)
      await appLog(
        env,
        "aviso",
        "webhook.clique",
        `Webhook de clique respondeu ${res.status}`,
        hit.orgId,
      );
  } catch {
    await appLog(env, "erro", "webhook.clique", "Webhook de clique não respondeu", hit.orgId);
  }
}

/** Saúde do destino: ok / quebrado a partir do status HTTP. */
export function healthOf(status: number | null): "ok" | "quebrado" {
  if (status === null) return "quebrado";
  return status >= 200 && status < 400 ? "ok" : "quebrado";
}

/** Cron: confere destinos mais antigos sem checagem (lote pequeno). */
export async function sweepLinkHealth(db: DB, limit = 40): Promise<number> {
  const stale = Date.now() - 24 * 60 * 60 * 1000;
  const rows = await db
    .select({ id: schema.links.id, destination: schema.links.destination })
    .from(schema.links)
    .where(or(isNull(schema.links.healthCheckedAt), lt(schema.links.healthCheckedAt, stale)))
    .orderBy(asc(schema.links.healthCheckedAt))
    .limit(limit);
  let checked = 0;
  for (const row of rows) {
    let status: number | null = null;
    try {
      const res = await fetch(row.destination, {
        method: "HEAD",
        redirect: "follow",
        signal: AbortSignal.timeout(8000),
      });
      status = res.status;
      if (status === 405 || status === 501) {
        const get = await fetch(row.destination, {
          method: "GET",
          redirect: "follow",
          signal: AbortSignal.timeout(8000),
        });
        status = get.status;
        await get.body?.cancel().catch(() => undefined);
      }
    } catch {
      status = null;
    }
    await db
      .update(schema.links)
      .set({ healthStatus: healthOf(status), healthCheckedAt: Date.now() })
      .where(eq(schema.links.id, row.id));
    checked++;
  }
  return checked;
}
