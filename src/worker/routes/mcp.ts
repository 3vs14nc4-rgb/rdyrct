import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { createError, EvlogError } from "evlog";
import { and, asc, eq } from "drizzle-orm";
import * as v from "valibot";
import type { JsonValue, LinkStats, OrgStats } from "../../shared/types";
import type { CallToolResult, Implementation, Tool } from "@modelcontextprotocol/sdk/types.js";
import { requireMcpAuth } from "@better-auth/mcp";
import * as schema from "../db/schema";
import type { AppEnv, DB, Env, SessionUser } from "../env";
import { withSession } from "../session";
import { getAuth } from "../better-auth";
import { mcpResource } from "../mcp-oauth";
import { enforceSignedApiRateLimit } from "../rate-limit";
import { orgRole } from "../org-role";
import { orgPlan, countActiveAddresses } from "../plan";
import { linkRoutes } from "./links";
import { orgRoutes } from "./orgs";
import { isValidHttpUrl } from "../util";
import { jsonBodyLimit } from "../body-limit";
import { APP_VERSION } from "../../shared/version";

// The remote MCP server (#139): the chatbot-connector surface, separate from the browser-only
// WebMCP tools in src/app/components/webmcp-*.tsx.

// Dispatches a tool call into the real route handler in-process, so plan caps, role checks and
// error shapes are the API's (#139). withSession runs again: a fresh app.request() starts a fresh
// Hono context.
const internal = new Hono<AppEnv>();
// Unrestricted: only dispatch() reaches this app, never a real request, so an OAuth token
// authenticates as it did at the public /api/mcp route (#242). A refusal keeps its words: Hono
// answers an HTTPException as plain text ok() cannot read. Anything else is rethrown.
internal.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ message: err.message }, err.status);
  if (EvlogError.isEvlogError(err))
    // SAFETY: every createError() call site passes a real HTTP status
    // (400-599); the fallback covers one that left it unset.
    return c.json({ message: err.message }, (err.status ?? 500) as ContentfulStatusCode);
  throw err;
});
internal.use("*", withSession());
internal.use("*", enforceSignedApiRateLimit);
internal.route("/orgs", orgRoutes);
internal.route("/orgs/:orgId/links", linkRoutes);

interface DispatchResult {
  status: number;
  json: JsonValue | null;
}

/** Hono's own `ExecutionContext` (`c.executionCtx`), not the Workers-runtime one: `internal.request()` wants this one. */
type ExecCtx = Context<AppEnv>["executionCtx"];

async function dispatch(
  env: Env,
  ctx: ExecCtx,
  authorization: string,
  method: string,
  path: string,
  body?: Record<string, JsonValue | undefined>,
): Promise<DispatchResult> {
  const headers = new Headers({ authorization });
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await internal.request(
    path,
    { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined },
    env,
    ctx,
  );
  // SAFETY: every route mounted on `internal` answers with `c.json(...)`, so
  // a parseable body is always a JsonValue; an unparseable one (an empty
  // 204, a crash) is the `null` this falls back to.
  const json = (await res.json().catch(() => null)) as JsonValue | null;
  return { status: res.status, json };
}

const errorBodySchema = v.object({ message: v.string() });

function ok(result: DispatchResult): JsonValue {
  if (result.status >= 200 && result.status < 300) return result.json ?? {};
  const parsed = v.safeParse(errorBodySchema, result.json);
  const message = parsed.success
    ? parsed.output.message
    : `O pedido falhou com status ${result.status}`;
  // SAFETY: `result.status` always came out of a Response this same Worker
  // built (internal.request), so it is a valid HTTP status code.
  throw createError({
    status: result.status as ContentfulStatusCode,
    message,
    why: "A rota da API por trás recusou o pedido.",
    fix: "Leia a mensagem: é a mesma que a própria API REST devolve.",
  });
}

function textResult(value: JsonValue): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }] };
}

function errorResult(message: string): CallToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

// safeParse and an early return: a thrown ValiError propagating through the MCP SDK's dispatch
// chain surfaces as an unhandled rejection even after our try/catch made a clean result (#139).
function parseArgs<T>(
  schema: v.GenericSchema<unknown, T>,
  raw: JsonValue | undefined,
): { ok: true; value: T } | { ok: false; result: CallToolResult } {
  const parsed = v.safeParse(schema, raw);
  if (parsed.success) return { ok: true, value: parsed.output };
  const message = parsed.issues[0]?.message;
  return {
    ok: false,
    result: errorResult(
      !message || message.startsWith("Invalid ")
        ? "Argumentos inválidos. Confira os campos e tente de novo."
        : message,
    ),
  };
}

async function userOrgs(db: DB, userId: string): Promise<{ id: string; name: string }[]> {
  return db
    .select({ id: schema.orgs.id, name: schema.orgs.name })
    .from(schema.orgMembers)
    .innerJoin(schema.orgs, eq(schema.orgMembers.orgId, schema.orgs.id))
    .where(eq(schema.orgMembers.userId, userId));
}

/** Absent `org_id` with more than one organization: the tool asks rather than guessing. */
async function resolveOrg(db: DB, user: SessionUser, orgId: string | undefined): Promise<string> {
  if (orgId) {
    if (!(await orgRole(db, user, orgId)))
      throw createError({
        status: 400,
        message: `Você não é membro da organização "${orgId}".`,
        why: "O argumento org_id nomeou uma organização da qual você não faz parte.",
        fix: "Use um org_id do qual você seja membro, ou omita.",
      });
    return orgId;
  }
  const orgs = await userOrgs(db, user.id);
  if (orgs.length === 1) return orgs[0]!.id;
  if (orgs.length === 0)
    throw createError({
      status: 400,
      message: "Você ainda não tem uma organização.",
      why: "Toda ferramenta precisa de uma organização para agir.",
      fix: "Crie uma primeiro.",
    });
  const names = orgs.map((o) => `${o.name} (${o.id})`).join(", ");
  throw createError({
    status: 400,
    message: `Você faz parte de mais de uma organização: ${names}. Diga qual (org_id).`,
    why: "org_id foi omitido e mais de uma organização correspondeu.",
    fix: "Chame a ferramenta de novo com um org_id explícito.",
  });
}

async function resolveDomainId(db: DB, orgId: string, hostname: string): Promise<string> {
  const rows = await db
    .select({ id: schema.domains.id, status: schema.domains.status })
    .from(schema.domains)
    .where(and(eq(schema.domains.orgId, orgId), eq(schema.domains.hostname, hostname)));
  const row = rows[0];
  if (!row)
    throw createError({
      status: 400,
      message: `"${hostname}" não é um dos domínios desta organização.`,
      why: "O argumento domain não correspondeu a um domínio desta organização.",
      fix: "Confira o hostname, ou omita domain para usar o domínio compartilhado.",
    });
  if (row.status !== "active")
    throw createError({
      status: 400,
      message: `"${hostname}" ainda não está ativo (ainda ${row.status}).`,
      why: "Um link só pode ir num domínio que terminou a configuração de DNS/TLS.",
      fix: "Espere o domínio ficar ativo, ou omita domain.",
    });
  return row.id;
}

interface LinkSummary {
  id: string;
  slug: string;
  domain: string | null;
  url: string;
  destination: string;
  title: string;
  clicks: number;
}

async function searchLinks(
  env: Env,
  ctx: ExecCtx,
  authorization: string,
  orgId: string,
  query: string,
): Promise<LinkSummary[]> {
  const params = new URLSearchParams({ q: query, limit: "10" });
  const result = ok(
    await dispatch(env, ctx, authorization, "GET", `/orgs/${orgId}/links?${params.toString()}`),
  );
  const page = v.parse(
    v.object({
      items: v.array(
        v.object({
          id: v.string(),
          slug: v.string(),
          domain: v.nullable(v.string()),
          url: v.string(),
          destination: v.string(),
          title: v.string(),
          clicks: v.number(),
        }),
      ),
    }),
    result,
  );
  return page.items;
}

/** Throws with the candidates named when more than one link matches, rather than acting on the wrong one. */
async function findOneLink(
  env: Env,
  ctx: ExecCtx,
  authorization: string,
  orgId: string,
  by: { slug?: string; destination?: string },
): Promise<LinkSummary> {
  const needle = by.slug ?? by.destination;
  if (!needle)
    throw createError({
      status: 400,
      message: "Informe uma palavra final ou uma URL de destino para encontrar o link.",
      why: "Nem slug nem destination foram informados.",
      fix: "Passe um dos dois.",
    });
  const candidates = await searchLinks(env, ctx, authorization, orgId, needle);
  const matches = by.slug
    ? candidates.filter((l) => l.slug === by.slug)
    : candidates.filter((l) => l.destination.includes(by.destination!));
  if (matches.length === 0)
    throw createError({
      status: 404,
      message: `Nenhum link encontrado para "${needle}".`,
      why: "Nada nos links desta organização correspondeu.",
      fix: "Confira a palavra final ou o destino e tente de novo.",
    });
  if (matches.length > 1) {
    const listed = matches.map((l) => `${l.slug} → ${l.destination}`).join(", ");
    throw createError({
      status: 400,
      message: `Mais de um link corresponde a "${needle}": ${listed}. Diga qual palavra final você quer.`,
      why: "O trecho do destino correspondeu a mais de um link.",
      fix: "Use a palavra final exata.",
    });
  }
  return matches[0]!;
}

const orgIdField = v.optional(v.string());

const createLinkArgs = v.object({
  destination: v.pipe(v.string(), v.trim(), v.minLength(1)),
  slug: v.optional(v.string()),
  title: v.optional(v.string()),
  domain: v.optional(v.string()),
  org_id: orgIdField,
});

const findByField = v.object({
  slug: v.optional(v.string()),
  destination: v.optional(v.string()),
});

const updateLinkArgs = v.object({
  ...findByField.entries,
  new_destination: v.optional(v.string()),
  title: v.optional(v.string()),
  org_id: orgIdField,
});

const deleteLinkArgs = v.object({ ...findByField.entries, org_id: orgIdField });

const listLinksArgs = v.object({ query: v.optional(v.string()), org_id: orgIdField });

const linkStatsArgs = v.object({
  slug: v.pipe(v.string(), v.trim(), v.minLength(1)),
  domain: v.optional(v.string()),
  org_id: orgIdField,
});

const orgStatsArgs = v.object({
  days: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(365))),
  org_id: orgIdField,
});

const planUsageArgs = v.object({ org_id: orgIdField });

const inviteArgs = v.object({
  email: v.pipe(v.string(), v.trim(), v.email()),
  role: v.optional(v.picklist(["viewer", "member", "admin"]), "member"),
  org_id: orgIdField,
});

// generate_qr_code is the one tool with no org-membership check (see the
// handler below), so this length cap is its only real cost control before
// the url reaches the qrcode library's own proportional-cost encoding work.
const qrArgs = v.object({ url: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(2048)) });

const ORG_ID_PROPERTY = {
  type: "string",
  description:
    "O id da organização. Deixe de fora quando a pessoa faz parte de uma organização só. Com mais de uma, a ferramenta responde com o nome e o id de cada uma; passe o id que ela quer dizer.",
};

const FIND_BY_SLUG = {
  type: "string",
  description:
    'A palavra final do link: a parte do link curto depois do domínio, "promo" num link curto que termina em /promo. list_links devolve a palavra final de cada link que encontra.',
};

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const TOOLS: Tool[] = [
  {
    name: "create_link",
    title: "Criar um link curto",
    description:
      "Encurta uma URL num link curto novo. Devolve o link em JSON: a URL curta (url), a palavra final, o destino, o título e o domínio, mais a contagem de links em uso da organização (quotaUsage). Precisa do papel de membro ou maior. Recusa quando a organização já tem um link para o mesmo destino no mesmo domínio, ou está no limite de links do plano. Alguns destinos são recusados (hosts bloqueados, outros encurtadores de links, links curtos do EliLink), e o erro diz qual. Num plano grátis, um que parece golpe é salvo em espera e não redireciona até o EliLink revisar.",
    inputSchema: {
      type: "object",
      properties: {
        destination: {
          type: "string",
          description: "A URL http(s) para onde o link curto manda quem visita.",
        },
        slug: {
          type: "string",
          description:
            "Uma palavra final à escolha da pessoa. Só é permitida com domain: links no domínio compartilhado sempre ganham uma palavra final aleatória. Deixe de fora para uma aleatória.",
        },
        title: {
          type: "string",
          description: "Um rótulo para o link, mostrado na lista de links da pessoa.",
        },
        domain: {
          type: "string",
          description:
            'O hostname de um dos domínios próprios ativos da organização, como "go.exemplo.com". Deixe de fora para usar o domínio compartilhado.',
        },
        org_id: ORG_ID_PROPERTY,
      },
      required: ["destination"],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: "update_link",
    title: "Atualizar um link curto",
    description:
      "Aponta um link existente para um destino novo, ou muda o título dele. A palavra final e a URL curta continuam as mesmas, então quem já tem o link chega ao destino novo; o destino antigo não é guardado. Encontre o link pela palavra final, ou pelo destino atual. Precisa do papel de membro ou maior. Devolve o link atualizado em JSON. Alguns destinos são recusados (hosts bloqueados, outros encurtadores de links, links curtos do EliLink), e o erro diz qual. Num plano grátis, um que parece golpe é salvo em espera e não redireciona até o EliLink revisar.",
    inputSchema: {
      type: "object",
      properties: {
        slug: FIND_BY_SLUG,
        destination: {
          type: "string",
          description:
            "Parte ou toda a URL de destino atual do link, para encontrá-lo quando a palavra final não é conhecida. Precisa corresponder a um link só.",
        },
        new_destination: {
          type: "string",
          description: "A URL http(s) para onde o link deve mandar quem visita daqui em diante.",
        },
        title: {
          type: "string",
          description: "O rótulo novo do link. Um texto vazio apaga.",
        },
        org_id: ORG_ID_PROPERTY,
      },
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "delete_link",
    title: "Apagar um link curto",
    description:
      "Apaga um link de vez: a URL curta para de funcionar e o histórico de cliques vai junto. Isso não pode ser desfeito. Encontre o link pela palavra final, ou pelo destino. Precisa do papel de membro ou maior. Devolve a palavra final do link apagado.",
    inputSchema: {
      type: "object",
      properties: {
        slug: FIND_BY_SLUG,
        destination: {
          type: "string",
          description:
            "Parte ou toda a URL de destino do link, para encontrá-lo quando a palavra final não é conhecida. Precisa corresponder a um link só.",
        },
        org_id: ORG_ID_PROPERTY,
      },
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: "list_links",
    title: "Encontrar links curtos",
    description:
      "Busca nos links de uma organização. Devolve uma lista JSON de até 10 links, cada um com id, palavra final, domínio (null para o domínio compartilhado), URL curta, destino, título e contagem de cliques.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Texto para comparar com a palavra final, o destino e o título de cada link. Deixe de fora para listar os links mais novos.",
        },
        org_id: ORG_ID_PROPERTY,
      },
    },
    annotations: READ_ONLY,
  },
  {
    name: "get_link_stats",
    title: "Ver os cliques de um link",
    description:
      "Quantos cliques um link teve e de onde vieram, no período mais longo que o plano da organização guarda. Devolve JSON: palavra final, domínio, URL curta, destino e título do link, cliques totais, cliques nos últimos 7 dias, o horário do último clique e contagens de cliques por país, origem e aparelho.",
    inputSchema: {
      type: "object",
      properties: {
        slug: FIND_BY_SLUG,
        domain: {
          type: "string",
          description:
            'O hostname do domínio próprio em que o link está, como "go.exemplo.com". Só é preciso quando a mesma palavra final está em mais de um domínio; sem ele, o link no domínio compartilhado vem primeiro.',
        },
        org_id: ORG_ID_PROPERTY,
      },
      required: ["slug"],
    },
    annotations: READ_ONLY,
  },
  {
    name: "get_org_stats",
    title: "Ver os cliques de uma organização",
    description:
      "Os links de uma organização no geral. Devolve JSON: cliques no período (totalClicks), o número de links, cliques nos últimos 7 dias, os links mais clicados no período e links sem cliques nos últimos 30 dias.",
    inputSchema: {
      type: "object",
      properties: {
        days: {
          type: "integer",
          minimum: 1,
          maximum: 365,
          description:
            "Quantos dias para trás contar cliques e ordenar links. Deixe de fora para o período mais longo que o plano da organização guarda; um maior é cortado para esse.",
        },
        org_id: ORG_ID_PROPERTY,
      },
    },
    annotations: READ_ONLY,
  },
  {
    name: "get_plan_usage",
    title: "Ver o uso do plano",
    description:
      'Quantos links o plano da organização permite e quantos ela usa. Devolve JSON: o plano ("free", "hobby" ou "pro", ou "unlimited" numa cópia que roda sem cobrança), links permitidos, links usados e links restantes.',
    inputSchema: { type: "object", properties: { org_id: ORG_ID_PROPERTY } },
    annotations: READ_ONLY,
  },
  {
    name: "invite_member",
    title: "Convidar um membro",
    description:
      "Convida alguém para a organização: envia por e-mail um link para entrar, que dura 7 dias. Precisa do papel de administrador ou maior, e de um lugar livre no plano. Pedir de novo para um endereço que já tem um convite aberto não envia um segundo e-mail; renova aquele convite com o papel informado. Devolve JSON: o convite, qualquer endereço que o e-mail não conseguiu alcançar (failed) e qualquer endereço que já tinha um convite aberto (reused).",
    inputSchema: {
      type: "object",
      properties: {
        email: { type: "string", description: "O endereço de e-mail para onde enviar o convite." },
        role: {
          type: "string",
          enum: ["viewer", "member", "admin"],
          default: "member",
          description:
            "O que o membro novo pode fazer: um visualizador só lê, um membro também cria e muda links, um administrador também gerencia membros.",
        },
        org_id: ORG_ID_PROPERTY,
      },
      required: ["email"],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  {
    name: "list_categories",
    title: "Listar categorias",
    description:
      "Categorias da organização por módulo (links, domínios, modelos, página, equipe, pixel, webhook), com cor e ícone. Devolve JSON.",
    inputSchema: {
      type: "object",
      properties: {
        module: {
          type: "string",
          description: "Filtrar por módulo, ex.: links. Deixe de fora para todos.",
        },
        org_id: ORG_ID_PROPERTY,
      },
    },
    annotations: READ_ONLY,
  },
  {
    name: "list_domains",
    title: "Listar domínios",
    description:
      "Domínios próprios da organização com status (ativo, conferindo DNS, emitindo certificado, erro). Use o hostname ativo no argumento domain de create_link. Devolve JSON.",
    inputSchema: { type: "object", properties: { org_id: ORG_ID_PROPERTY } },
    annotations: READ_ONLY,
  },
  {
    name: "generate_qr_code",
    title: "Criar um QR code",
    description:
      "Cria um QR code para qualquer URL http(s), como a url de um link curto. Não muda nada em nenhuma organização. Devolve uma imagem PNG de 512 por 512.",
    inputSchema: {
      type: "object",
      properties: {
        url: {
          type: "string",
          maxLength: 2048,
          description: "A URL http(s) que o QR code abre.",
        },
      },
      required: ["url"],
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
];

const SERVER_INSTRUCTIONS = [
  "O EliLink cria links curtos, conta os cliques deles e cria QR codes.",
  "Toda ferramenta, menos generate_qr_code, age numa organização. Deixe org_id de fora quando a pessoa faz parte de uma; se fizer parte de mais, a ferramenta responde com o nome e o id de cada uma, e você chama de novo com o id que ela quer dizer.",
  'A palavra final é a parte de um link curto depois do domínio: num link curto que termina em /promo, a palavra final é "promo". Encontre um link pela palavra final, ou pelo destino quando a pessoa nomear a página para onde ele aponta. list_links devolve os dois.',
  "Links no domínio compartilhado ganham uma palavra final aleatória. Uma palavra final escolhida precisa de um dos domínios próprios da organização (o argumento domain).",
  "Uma ferramenta recusa o que o papel ou o plano da pessoa não permite, e diz o porquê. Repasse isso em vez de tentar de novo.",
].join("\n");

/** Its URLs come from APP_URL, so a self-hosted copy points at itself. Both icons are in public/. */
function serverInfo(env: Env): Implementation {
  return {
    name: "EliLink",
    version: APP_VERSION,
    title: "EliLink",
    description:
      "Crie e mude links curtos, leia as estatísticas de cliques deles, confira os limites do plano, convide colegas de equipe e crie QR codes.",
    websiteUrl: env.APP_URL,
    icons: [
      { src: `${env.APP_URL}/connector-icon.svg`, mimeType: "image/svg+xml", sizes: ["any"] },
      { src: `${env.APP_URL}/connector-icon.png`, mimeType: "image/png", sizes: ["512x512"] },
    ],
  };
}

interface ToolCtx {
  env: Env;
  ctx: ExecCtx;
  db: DB;
  user: SessionUser;
  authorization: string;
  rawArgs: JsonValue | undefined;
}

type ToolHandler = (t: ToolCtx) => Promise<CallToolResult>;

async function createLink(t: ToolCtx): Promise<CallToolResult> {
  const parsed = parseArgs(createLinkArgs, t.rawArgs);
  if (!parsed.ok) return parsed.result;
  const args = parsed.value;
  const orgId = await resolveOrg(t.db, t.user, args.org_id);
  const domainId = args.domain ? await resolveDomainId(t.db, orgId, args.domain) : undefined;
  const dto = ok(
    await dispatch(t.env, t.ctx, t.authorization, "POST", `/orgs/${orgId}/links`, {
      destination: args.destination,
      slug: args.slug,
      title: args.title,
      domainId,
    }),
  );
  return textResult(dto);
}

async function updateLink(t: ToolCtx): Promise<CallToolResult> {
  const parsed = parseArgs(updateLinkArgs, t.rawArgs);
  if (!parsed.ok) return parsed.result;
  const args = parsed.value;
  const orgId = await resolveOrg(t.db, t.user, args.org_id);
  const link = await findOneLink(t.env, t.ctx, t.authorization, orgId, args);
  const dto = ok(
    await dispatch(t.env, t.ctx, t.authorization, "PATCH", `/orgs/${orgId}/links/${link.id}`, {
      destination: args.new_destination,
      title: args.title,
    }),
  );
  return textResult(dto);
}

async function deleteLink(t: ToolCtx): Promise<CallToolResult> {
  const parsed = parseArgs(deleteLinkArgs, t.rawArgs);
  if (!parsed.ok) return parsed.result;
  const args = parsed.value;
  const orgId = await resolveOrg(t.db, t.user, args.org_id);
  const link = await findOneLink(t.env, t.ctx, t.authorization, orgId, args);
  ok(await dispatch(t.env, t.ctx, t.authorization, "DELETE", `/orgs/${orgId}/links/${link.id}`));
  return textResult({ deleted: link.slug });
}

async function listLinksTool(t: ToolCtx): Promise<CallToolResult> {
  const parsed = parseArgs(listLinksArgs, t.rawArgs);
  if (!parsed.ok) return parsed.result;
  const args = parsed.value;
  const orgId = await resolveOrg(t.db, t.user, args.org_id);
  const links = await searchLinks(t.env, t.ctx, t.authorization, orgId, args.query ?? "");
  // SAFETY: a round trip, not a cast: LinkSummary is plain JSON, but a named interface has no
  // index signature so TS rejects it as a JsonValue; JSON.parse's return is one. structuredClone
  // would keep the narrow type.
  // eslint-disable-next-line react-doctor/no-json-parse-stringify-clone
  return textResult(JSON.parse(JSON.stringify(links)) as JsonValue);
}

type LinkStatsSummary = Pick<
  LinkStats,
  | "slug"
  | "domain"
  | "url"
  | "destination"
  | "title"
  | "totalClicks"
  | "clicks7d"
  | "lastClick"
  | "countries"
  | "referrers"
  | "devices"
>;

type OrgStatsSummary = Pick<
  OrgStats,
  "totalClicks" | "totalLinks" | "clicks7d" | "topLinks" | "deadLinks"
>;

async function getLinkStats(t: ToolCtx): Promise<CallToolResult> {
  const parsed = parseArgs(linkStatsArgs, t.rawArgs);
  if (!parsed.ok) return parsed.result;
  const args = parsed.value;
  const orgId = await resolveOrg(t.db, t.user, args.org_id);
  const qs = args.domain ? `?domain=${encodeURIComponent(args.domain)}` : "";
  const stats = ok(
    await dispatch(
      t.env,
      t.ctx,
      t.authorization,
      "GET",
      `/orgs/${orgId}/links/stats/${encodeURIComponent(args.slug)}${qs}`,
    ),
  );
  // SAFETY: dispatched to our own /links/stats route, whose body is a
  // LinkStats; the round trip narrows it the same way listLinksTool's does
  // above, and turns the trimmed object below back into a JsonValue.
  // eslint-disable-next-line react-doctor/no-json-parse-stringify-clone
  const s = JSON.parse(JSON.stringify(stats)) as LinkStats;
  // Dashboard chart data is dropped: the full DTO was ~370 lines of mostly zeros for a fresh link.
  const summary: LinkStatsSummary = {
    slug: s.slug,
    domain: s.domain,
    url: s.url,
    destination: s.destination,
    title: s.title,
    totalClicks: s.totalClicks,
    clicks7d: s.clicks7d,
    lastClick: s.lastClick,
    countries: s.countries,
    referrers: s.referrers,
    devices: s.devices,
  };
  // eslint-disable-next-line react-doctor/no-json-parse-stringify-clone
  return textResult(JSON.parse(JSON.stringify(summary)));
}

async function getOrgStats(t: ToolCtx): Promise<CallToolResult> {
  const parsed = parseArgs(orgStatsArgs, t.rawArgs);
  if (!parsed.ok) return parsed.result;
  const args = parsed.value;
  const orgId = await resolveOrg(t.db, t.user, args.org_id);
  const qs = args.days ? `?days=${args.days}` : "";
  const stats = ok(
    await dispatch(t.env, t.ctx, t.authorization, "GET", `/orgs/${orgId}/stats${qs}`),
  );
  // SAFETY: dispatched to our own /stats route, whose body is an OrgStats;
  // same round trip as getLinkStats above.
  // eslint-disable-next-line react-doctor/no-json-parse-stringify-clone
  const s = JSON.parse(JSON.stringify(stats)) as OrgStats;
  const summary: OrgStatsSummary = {
    totalClicks: s.totalClicks,
    totalLinks: s.totalLinks,
    clicks7d: s.clicks7d,
    topLinks: s.topLinks,
    deadLinks: s.deadLinks,
  };
  // eslint-disable-next-line react-doctor/no-json-parse-stringify-clone
  return textResult(JSON.parse(JSON.stringify(summary)));
}

async function getPlanUsage(t: ToolCtx): Promise<CallToolResult> {
  const parsed = parseArgs(planUsageArgs, t.rawArgs);
  if (!parsed.ok) return parsed.result;
  const args = parsed.value;
  const orgId = await resolveOrg(t.db, t.user, args.org_id);
  const [{ plan, limits }, used] = await Promise.all([
    orgPlan(t.db, orgId),
    countActiveAddresses(t.db, orgId),
  ]);
  return textResult({ plan, allowed: limits.links, used, left: Math.max(0, limits.links - used) });
}

async function inviteMember(t: ToolCtx): Promise<CallToolResult> {
  const parsed = parseArgs(inviteArgs, t.rawArgs);
  if (!parsed.ok) return parsed.result;
  const args = parsed.value;
  const orgId = await resolveOrg(t.db, t.user, args.org_id);
  const result = ok(
    await dispatch(t.env, t.ctx, t.authorization, "POST", `/orgs/${orgId}/invites`, {
      role: args.role,
      emails: [args.email],
    }),
  );
  return textResult(result);
}

// pngjs's defaults cost ~1.7s CPU per 512px code in workerd (all five filters per scanline). QR
// rows repeat in module-sized blocks, so the Up filter plus plain deflate takes ~145ms and a
// smaller file.
const QR_PNG_OPTS = { filterType: 2, deflateStrategy: 0 };

async function generateQrCode(t: ToolCtx): Promise<CallToolResult> {
  const parsed = parseArgs(qrArgs, t.rawArgs);
  if (!parsed.ok) return parsed.result;
  const args = parsed.value;
  if (!isValidHttpUrl(args.url)) return errorResult("Isso não é uma URL http(s) válida.");
  const QRCode = await import("qrcode");
  const png = new Uint8Array(
    await QRCode.toBuffer(args.url, { width: 512, margin: 2, rendererOpts: QR_PNG_OPTS }),
  );
  let binary = "";
  for (let i = 0; i < png.length; i++) binary += String.fromCharCode(png[i]!);
  return { content: [{ type: "image", data: btoa(binary), mimeType: "image/png" }] };
}

const listCategoriesArgs = v.object({ module: v.optional(v.string()), org_id: orgIdField });

async function listCategories(t: ToolCtx): Promise<CallToolResult> {
  const parsed = parseArgs(listCategoriesArgs, t.rawArgs);
  if (!parsed.ok) return parsed.result;
  const orgId = await resolveOrg(t.db, t.user, parsed.value.org_id);
  const where = parsed.value.module
    ? and(eq(schema.categories.orgId, orgId), eq(schema.categories.module, parsed.value.module))
    : eq(schema.categories.orgId, orgId);
  const rows = await t.db
    .select({
      id: schema.categories.id,
      module: schema.categories.module,
      name: schema.categories.name,
      color: schema.categories.color,
      icon: schema.categories.icon,
    })
    .from(schema.categories)
    .where(where)
    .orderBy(asc(schema.categories.module), asc(schema.categories.name));
  // SAFETY: rows são registros planos do D1 (texto/número/nulo); o clone JSON
  // só normaliza pra JsonValue, sem inventar campo.
  return textResult(JSON.parse(JSON.stringify(rows)) as JsonValue);
}

async function listDomains(t: ToolCtx): Promise<CallToolResult> {
  const parsed = parseArgs(planUsageArgs, t.rawArgs);
  if (!parsed.ok) return parsed.result;
  const orgId = await resolveOrg(t.db, t.user, parsed.value.org_id);
  const rows = await t.db
    .select({
      id: schema.domains.id,
      hostname: schema.domains.hostname,
      status: schema.domains.status,
      rootRedirect: schema.domains.rootRedirect,
      createdAt: schema.domains.createdAt,
    })
    .from(schema.domains)
    .where(eq(schema.domains.orgId, orgId))
    .orderBy(asc(schema.domains.hostname));
  // SAFETY: rows são registros planos do D1 (texto/número/nulo); o clone JSON
  // só normaliza pra JsonValue, sem inventar campo.
  return textResult(JSON.parse(JSON.stringify(rows)) as JsonValue);
}

const TOOL_HANDLERS = {
  create_link: createLink,
  update_link: updateLink,
  delete_link: deleteLink,
  list_links: listLinksTool,
  get_link_stats: getLinkStats,
  get_org_stats: getOrgStats,
  get_plan_usage: getPlanUsage,
  invite_member: inviteMember,
  list_categories: listCategories,
  list_domains: listDomains,
  generate_qr_code: generateQrCode,
} satisfies Record<string, ToolHandler>;

async function handleTool(name: string, t: ToolCtx): Promise<CallToolResult> {
  if (!Object.hasOwn(TOOL_HANDLERS, name)) return errorResult(`Ferramenta desconhecida "${name}".`);
  // SAFETY: the hasOwn check above confirms `name` is one of TOOL_HANDLERS'
  // own literal keys (not an inherited one, unlike `in`), which is exactly
  // what `keyof typeof TOOL_HANDLERS` is.
  return TOOL_HANDLERS[name as keyof typeof TOOL_HANDLERS](t);
}

export const mcpRoutes = new Hono<AppEnv>();
mcpRoutes.use("*", jsonBodyLimit());

mcpRoutes.all("/", async (c) => {
  const log = c.get("log");
  log.set({ route: "/api/mcp" });
  const user = c.var.user;
  const authorization = c.req.header("authorization");
  if (!user || !authorization) {
    // requireMcpAuth só monta o desafio RFC 9728; o corpo 401 da biblioteca é
    // inglês com id null, então mantemos o cabeçalho e respondemos em PT-BR.
    const challenge = await requireMcpAuth(
      getAuth(c.env),
      () => {
        throw createError({
          status: 401,
          message: "Você não entrou",
          why: "Este endpoint aceita um token de acesso OAuth ou uma chave de API, não uma sessão do navegador.",
          fix: "Conecte via OAuth a partir de um cliente MCP, ou envie Authorization: Bearer <chave de API> criada em API → Chaves de API.",
        });
      },
      { resource: mcpResource(c.env) },
    )(c.req.raw.clone());
    // SAFETY: corpo JSON-RPC já parseado; só o id é lido, e id ausente vira null.
    const raw = (await c.req.raw
      .clone()
      .json()
      .catch(() => null)) as { id?: JsonValue } | null;
    const headers = new Headers(challenge.headers);
    headers.set("content-type", "application/json");
    return new Response(
      JSON.stringify({
        jsonrpc: "2.0",
        error: {
          code: -32000,
          message:
            "Você não entrou. Conecte via OAuth ou envie Authorization: Bearer <chave de API> criada em API → Chaves de API.",
        },
        id: raw?.id ?? null,
      }),
      { status: 401, headers },
    );
  }

  // The MCP SDK (and the ajv and zod it brings) loads here, on the one route
  // that speaks MCP, rather than on every cold start of the Worker.
  const [
    { Server },
    { CallToolRequestSchema, ListToolsRequestSchema },
    { StreamableHTTPTransport },
  ] = await Promise.all([
    import("@modelcontextprotocol/sdk/server/index.js"),
    import("@modelcontextprotocol/sdk/types.js"),
    import("@hono/mcp"),
  ]);
  const server = new Server(serverInfo(c.env), {
    capabilities: { tools: {} },
    instructions: SERVER_INSTRUCTIONS,
  });
  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: TOOLS }));
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    try {
      return await handleTool(request.params.name, {
        env: c.env,
        ctx: c.executionCtx,
        db: c.var.db,
        user,
        authorization,
        // SAFETY: MCP tool call arguments arrive as a JSON-RPC params object,
        // already parsed JSON; each tool's own v.parse validates its shape.
        rawArgs: request.params.arguments as JsonValue | undefined,
      });
    } catch (err) {
      // A tool failure is not a protocol error: the agent gets a readable reason it can explain (#139).
      // Only HTTPException and createError() messages are shown as-is; anything else gets a generic
      // message and is logged server-side.
      if (err instanceof HTTPException) return errorResult(err.message);
      if (EvlogError.isEvlogError(err)) return errorResult(err.message);
      log.error(err instanceof Error ? err : new Error(String(err)));
      return errorResult("Essa chamada de ferramenta falhou.");
    }
  });

  const transport = new StreamableHTTPTransport({ enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(c);
});
