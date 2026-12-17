import { Hono } from "hono";
import { sql } from "drizzle-orm";
import type { AppEnv, Env } from "../env";
import { APP_VERSION } from "../../shared/version";

/** Integração Cloudflare do admin: só leitura, credencial nunca sai daqui. */
export const adminCloudflareRoutes = new Hono<AppEnv>();

interface CfEnvelope<T> {
  success: boolean;
  result?: T;
  errors?: { message?: string }[];
}

async function cfGet<T>(
  env: Env,
  path: string,
): Promise<{ ok: true; result: T } | { ok: false; motivo: string }> {
  try {
    const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
      headers: { authorization: `Bearer ${env.CF_API_TOKEN}` },
      signal: AbortSignal.timeout(8000),
    });
    // SAFETY: envelope padrão da API da Cloudflare; campos lidos são opcionais.
    const body = (await res.json().catch(() => null)) as CfEnvelope<T> | null;
    if (!res.ok || !body?.success || body.result === undefined) {
      const msg = body?.errors?.[0]?.message;
      return {
        ok: false,
        motivo: msg ? `Cloudflare respondeu: ${msg}` : `Cloudflare respondeu ${res.status}`,
      };
    }
    return { ok: true, result: body.result };
  } catch {
    return { ok: false, motivo: "Sem resposta da API da Cloudflare (tempo esgotado ou rede)" };
  }
}

adminCloudflareRoutes.get("/", async (c) => {
  const env = c.env;
  const db = c.var.db;

  const [d1Ok, kvOk, counts] = await Promise.all([
    db
      .all(sql`SELECT 1 AS ok`)
      .then(() => true)
      .catch(() => false),
    env.LINKS.get("slug:__healthcheck__")
      .then(() => true)
      .catch(() => false),
    db
      .all<{ links: number; orgs: number; domains: number }>(
        sql`SELECT (SELECT COUNT(*) FROM links) AS links,
                   (SELECT COUNT(*) FROM orgs) AS orgs,
                   (SELECT COUNT(*) FROM domains) AS domains`,
      )
      .then((r) => r[0] ?? { links: 0, orgs: 0, domains: 0 })
      .catch(() => ({ links: 0, orgs: 0, domains: 0 })),
  ]);

  const domainRows = await db
    .all<{ hostname: string; status: string; org: string }>(
      sql`SELECT d.hostname, d.status, o.name AS org FROM domains d JOIN orgs o ON o.id = d.org_id ORDER BY d.hostname`,
    )
    .catch(() => []);

  const tokenConfigured = !!env.CF_API_TOKEN;
  const zoneConfigured = !!env.CF_ZONE_ID;

  let zone: { name: string; status: string; plan: string } | null = null;
  let dns: { type: string; name: string; content: string; proxied: boolean }[] = [];
  let analytics: { requests24h: number; bandwidth24h: number } | null = null;
  let apiMotivo: string | null = null;

  if (tokenConfigured && zoneConfigured) {
    const [zoneRes, dnsRes, analyticsRes] = await Promise.all([
      cfGet<{ name: string; status: string; plan?: { name?: string } }>(
        env,
        `/zones/${env.CF_ZONE_ID}`,
      ),
      cfGet<{ type: string; name: string; content: string; proxied: boolean }[]>(
        env,
        `/zones/${env.CF_ZONE_ID}/dns_records?per_page=100`,
      ),
      cfGet<{ totals?: { requests?: { all?: number }; bandwidth?: { all?: number } } }>(
        env,
        `/zones/${env.CF_ZONE_ID}/analytics/dashboard?since=-1440&continuous=true`,
      ),
    ]);
    if (zoneRes.ok) {
      zone = {
        name: zoneRes.result.name,
        status: zoneRes.result.status,
        plan: zoneRes.result.plan?.name ?? "Free",
      };
    } else {
      apiMotivo = zoneRes.motivo;
    }
    if (dnsRes.ok) {
      dns = dnsRes.result
        .filter((r) => r.name.includes("links") || r.name === env.APP_HOST)
        .map((r) => ({ type: r.type, name: r.name, content: r.content, proxied: !!r.proxied }));
    }
    if (analyticsRes.ok && analyticsRes.result.totals) {
      analytics = {
        requests24h: analyticsRes.result.totals.requests?.all ?? 0,
        bandwidth24h: analyticsRes.result.totals.bandwidth?.all ?? 0,
      };
    }
  } else {
    apiMotivo = !tokenConfigured
      ? "Token da Cloudflare não configurado no Worker (secret CF_API_TOKEN). Sem ele, zona, DNS e tráfego ficam indisponíveis; o resto do painel funciona."
      : "Zona não configurada no Worker (CF_ZONE_ID).";
  }

  const lacolmeia = domainRows.find((d) => d.hostname === "links.lacolmeia.com.br");

  return c.json({
    host: env.APP_HOST,
    appUrl: env.APP_URL,
    version: APP_VERSION,
    bindings: [
      { nome: "Worker (EliLink)", ok: true, detalhe: env.APP_HOST },
      {
        nome: "D1 (banco)",
        ok: d1Ok,
        detalhe: `${counts.links} links · ${counts.orgs} organizações`,
      },
      { nome: "KV (redirect rápido)", ok: kvOk, detalhe: "slug → destino" },
      { nome: "Fila de armazenamento", ok: !!env.STORAGE_QUEUE, detalhe: "rdyrct-storage + DLQ" },
      {
        nome: "Workflows",
        ok: !!(env.DOMAIN_ACTIVATE && env.LINK_IMPORT),
        detalhe: "domínio, importação, exclusão, newsletter",
      },
      { nome: "Durable Object (cliques)", ok: !!env.CLICK_BUFFER, detalhe: "buffer de cliques" },
      { nome: "Rate limit", ok: !!env.RATE_LIMIT, detalhe: "abuso de auth, escrita e cliques" },
      {
        nome: "R2 (mídia)",
        ok: !!env.MEDIA,
        detalhe: env.MEDIA ? "ligado" : "desligado — logo de QR fica no KV (256 KB)",
      },
    ],
    tokenConfigured,
    zoneConfigured,
    zone,
    dns,
    analytics,
    analyticsMotivo: analytics
      ? null
      : "Tráfego da zona indisponível: a API de analytics exige permissão extra no token (Zone Analytics Read) e no Free os dados são amostrados. Cliques do EliLink seguem na aba Estatísticas.",
    apiMotivo,
    domains: domainRows,
    lacolmeia: {
      hostname: "links.lacolmeia.com.br",
      status: lacolmeia ? lacolmeia.status : "aguardando domínio",
      steps: [
        "Trazer lacolmeia.com.br pra mesma conta Cloudflare (zona ativa)",
        "Adicionar a rota links.lacolmeia.com.br no Worker (custom domain) e redeploy em lote",
        "No painel, em Domínios, adicionar links.lacolmeia.com.br na organização e tornar padrão",
        "Prova: criar link de teste no domínio novo, conferir o redirect e apagar",
      ],
    },
    freeLimits:
      "Plano Free: Worker, D1, KV, filas e domínios próprios sem custo novo. E-mail pra qualquer pessoa e R2 seguem fora do Free.",
  });
});
