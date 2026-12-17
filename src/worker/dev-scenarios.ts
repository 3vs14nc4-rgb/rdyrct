import type { Context } from "hono";
import type { AppEnv } from "./env";
import { getAuth } from "./better-auth";
import { lookup } from "../shared/lookup";
import { PLAN_LIMITS } from "../shared/types";
import * as v from "valibot";
import { parseBody } from "./schemas";

// Two fences keep it out of anything real: index.ts imports it only under import.meta.env.DEV (tests/e2e/production checks the route is gone),
// and it signs in only as @seed.test accounts with the seeder shared password.

const SEED_PASSWORD = "seed-password-123";

type Scenario = {
  title: string;
  about: string;
  start: string;
  sql: string;
};

const ownerOf = (where: string, order = "links DESC", skip = 0) => `
  SELECT u.email, o.id AS orgId,
    (SELECT count(*) FROM links l WHERE l.org_id = o.id) AS links
  FROM orgs o
  JOIN org_members m ON m.org_id = o.id AND m.role = 'owner'
  JOIN user u ON u.id = m.user_id
  WHERE u.email LIKE '%@seed.test' AND ${where}
  ORDER BY ${order} LIMIT 1 OFFSET ${skip}`;

const notDowngraded = "o.id NOT IN (SELECT org_id FROM org_entitlements) AND o.locked_at IS NULL";

const SCENARIOS = {
  "pro-owner": {
    title: "Dono Pro",
    about: "Uma organização Pro movimentada: muitos links, membros, um domínio próprio.",
    start: "/dashboard",
    sql: ownerOf(`u.plan = 'pro' AND ${notDowngraded}`),
  },
  // Second-busiest Pro org, without the edge-case rows (RTL titles, long slugs) of pro-owner. The landing screenshots come from it (scripts/showcase-shots.ts).
  showcase: {
    title: "Vitrine",
    about: "Uma organização Pro arrumada para capturas de tela: títulos comuns, domínio próprio.",
    start: "/dashboard",
    sql: ownerOf(`u.plan = 'pro' AND ${notDowngraded}`, "links DESC", 1),
  },
  "hobby-owner": {
    title: "Dono Hobby",
    about: "Uma organização paga no plano menor.",
    start: "/dashboard",
    sql: ownerOf(`u.plan = 'hobby' AND ${notDowngraded}`),
  },
  "free-owner": {
    title: "Dono Grátis",
    about: "Uma organização grátis comum com alguns links.",
    start: "/dashboard",
    sql: ownerOf(
      `u.plan = 'free' AND ${notDowngraded} AND o.id LIKE 'seed-%' AND o.id NOT LIKE 'seed-scn-%'`,
    ),
  },
  fresh: {
    title: "Conta novinha",
    about: "Criada há um minuto. Sem links, sem cliques.",
    start: "/dashboard",
    sql: ownerOf("u.email = 'fresh.account@seed.test'"),
  },
  member: {
    title: "Membro, não dono",
    about: "Faz parte de uma organização paga como membro.",
    start: "/links",
    sql: `SELECT u.email, m.org_id AS orgId FROM org_members m JOIN user u ON u.id = m.user_id
      JOIN org_members om ON om.org_id = m.org_id AND om.role = 'owner'
      JOIN user owner ON owner.id = om.user_id
      WHERE m.role = 'member' AND u.email LIKE '%@seed.test' AND owner.plan IN ('hobby', 'pro')
        AND m.org_id NOT IN (SELECT org_id FROM org_entitlements) LIMIT 1`,
  },
  viewer: {
    title: "Visualizador",
    about: "Rebaixado a visualizador por um downgrade: lê, não pode mudar.",
    start: "/links",
    sql: `SELECT u.email, m.org_id AS orgId FROM org_members m JOIN user u ON u.id = m.user_id
      WHERE m.role = 'viewer' AND u.email LIKE '%@seed.test' LIMIT 1`,
  },
  "over-plan": {
    title: "Acima do plano, acabou de fazer downgrade",
    about: "Período de tolerância correndo: links, membros e um domínio acima do Grátis.",
    start: "/dashboard",
    sql: ownerOf(
      "o.id IN (SELECT org_id FROM org_entitlements WHERE grace_ends_at > unixepoch() * 1000)",
      "(SELECT grace_ends_at FROM org_entitlements e WHERE e.org_id = o.id) DESC",
    ),
  },
  "grace-ended": {
    title: "Período de tolerância acabado",
    about: "O domínio próprio parou de servir.",
    start: "/domains",
    sql: ownerOf(
      "o.id IN (SELECT org_id FROM org_entitlements WHERE grace_ends_at <= unixepoch() * 1000)",
    ),
  },
  "locked-org": {
    title: "Organização somente leitura",
    about: "Um dono acima do teto de organizações, olhando a organização que foi travada.",
    start: "/dashboard",
    sql: ownerOf("o.locked_at IS NOT NULL"),
  },
  "click-cap": {
    title: "No teto de cliques",
    about: "Uma organização grátis que usou os cliques contados deste mês.",
    start: "/billing",
    sql: `SELECT u.email, o.id AS orgId FROM org_click_usage c
      JOIN orgs o ON o.id = c.org_id
      JOIN org_members m ON m.org_id = o.id AND m.role = 'owner'
      JOIN user u ON u.id = m.user_id
      WHERE u.plan = 'free' AND u.email LIKE '%@seed.test' AND ${notDowngraded}
        -- This month only (UTC, as the counter is kept), and really at the cap:
        -- last month's capped org has a fresh allowance today.
        AND c.month = strftime('%Y-%m', 'now') AND c.clicks >= ${PLAN_LIMITS.free.trackedClicks}
      ORDER BY c.clicks DESC LIMIT 1`,
  },
  unasked: {
    title: "Não perguntado sobre e-mail",
    about: "Uma conta existente que o diálogo único de novidades e ofertas ainda não perguntou.",
    start: "/dashboard",
    sql: ownerOf("u.email = 'unasked.account@seed.test'"),
  },
  admin: {
    title: "Administrador da plataforma",
    about: "Vê a seção Plataforma.",
    start: "/admin",
    sql: ownerOf("u.email = 'platform.admin@seed.test'"),
  },
} satisfies Record<string, Scenario>;

const PAGES = [
  "/dashboard",
  "/analytics",
  "/links",
  "/domains",
  "/members",
  "/organization",
  "/api-keys",
  "/billing",
  "/settings",
];

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);

function indexPage(): string {
  const rows = Object.entries(SCENARIOS)
    .map(
      ([key, s]) =>
        `<li><a href="/__dev/scenarios/${key}"><b>${esc(s.title)}</b></a> <span>${esc(s.about)}</span><br>${PAGES.map(
          (p) =>
            `<a class="p" href="/__dev/scenarios/${key}?to=${encodeURIComponent(p)}">${p.slice(1)}</a>`,
        ).join(" ")}</li>`,
    )
    .join("");
  return `<!doctype html><meta charset="utf-8"><title>Cenários de desenvolvimento</title>
<style>body{font:15px/1.5 system-ui;margin:40px auto;max-width:760px;padding:0 20px;background:#f7f4ef;color:#2a2733}
li{margin:0 0 18px}span{color:#544f61}a{color:#745ab8}.p{font-size:13px;margin-right:8px}code{font-size:13px}</style>
<h1>Cenários de desenvolvimento</h1><p>Entra como uma conta semeada naquele estado. Precisa de <code>bun run db:seed:local</code>. Só builds de desenvolvimento.</p><ul>${rows}</ul>`;
}

// index.ts calls it with its own context so the request carries the app wide event (evlog include names /__dev).
export async function handleDev(c: Context<AppEnv>): Promise<Response> {
  const log = c.get("log");
  const path = new URL(c.req.url).pathname;
  log?.set({ route: path });
  if (c.req.method === "GET" && path === "/__dev/scenarios") return c.html(indexPage());
  const name = /^\/__dev\/scenarios\/([a-z-]+)$/.exec(path)?.[1];
  if (c.req.method === "GET" && name) return signInAs(c, name);
  if (c.req.method === "POST" && path === "/__dev/test-account") return createTestAccount(c);
  return c.text("Não encontrado", 404);
}

async function signInAs(c: Context<AppEnv>, name: string): Promise<Response> {
  c.get("log")?.set({ scenario: { name } });
  const scenario: Scenario | undefined = lookup(SCENARIOS, name);
  if (!scenario) return c.text(`Nenhum cenário "${name}". Veja /__dev/scenarios`, 404);

  const row = await c.env.DB.prepare(scenario.sql).first<{ email: string; orgId: string }>();
  if (!row)
    return c.text(
      `Nenhuma conta semeada está no estado "${name}". Rode bun run db:seed:local.`,
      409,
    );
  if (!row.email.endsWith("@seed.test"))
    return c.text("Os cenários só entram como contas semeadas.", 403);

  const signIn = await getAuth(c.env).api.signInEmail({
    body: { email: row.email, password: SEED_PASSWORD },
    asResponse: true,
  });
  if (!signIn.ok) return c.text(`Não foi possível entrar como ${row.email}: ${signIn.status}`, 502);

  const res = new Response(hopPage(scenario, row, landing(c.req.query("to"), scenario)), {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
  for (const cookie of signIn.headers.getSetCookie()) res.headers.append("set-cookie", cookie);
  return res;
}

// Only plain paths: nothing that could leave the site or end the script it is written into.
function landing(to: string | undefined, scenario: Scenario): string {
  return to && /^\/[a-z0-9/_?=&.-]*$/i.test(to) && !to.startsWith("//") ? to : scenario.start;
}

// JSON.stringify leaves < alone, so </script> in a value would end the script early.
const inScript = (value: string) => JSON.stringify(value).replace(/</g, "\\u003c");

// Sets localStorage before opening the app; the cached /user is cleared so the shell paints the new account.
function hopPage(scenario: Scenario, row: { email: string; orgId: string }, target: string) {
  return `<!doctype html><meta charset="utf-8"><title>${esc(scenario.title)}</title><script>
localStorage.setItem("EliLink:currentOrg", ${inScript(row.orgId)});
localStorage.setItem("EliLink:consent:v2", "rejected");
localStorage.setItem("EliLink:consent:v2:at", String(Date.now()));
localStorage.removeItem("EliLink:user:v2");
location.replace(${inScript(target)});
</script>Entrando como ${esc(row.email)}…`;
}

const testAccountSchema = v.object({
  email: v.pipe(v.string(), v.email()),
  password: v.pipe(v.string(), v.minLength(8)),
  // Test accounts are already asked about marketing email, so the dialog does not open over every spec; asked: false gives one that has not answered.
  asked: v.optional(v.boolean(), true),
});

// Goes through BetterAuth own adapter, so the hooks a real sign-up runs still run. Only creates a new address, and never SUPERADMIN_EMAIL, even before it exists:
// anyone who can reach a dev server on the network could claim it after a database reset.
async function createTestAccount(c: Context<AppEnv>): Promise<Response> {
  const { email, password, asked } = parseBody(testAccountSchema, await c.req.json());
  if (email.toLowerCase() === c.env.SUPERADMIN_EMAIL.toLowerCase())
    return c.text("O endereço do administrador da plataforma não pode ser criado aqui.", 403);
  const auth = getAuth(c.env);
  const ctx = await auth.$context;
  if (await ctx.internalAdapter.findUserByEmail(email)) return c.text(`${email} já existe.`, 409);

  const user = await ctx.internalAdapter.createUser(
    {
      email,
      name: email.split("@")[0],
      emailVerified: true,
    },
    { method: "email-password" },
  );
  await ctx.internalAdapter.linkAccount({
    userId: user.id,
    providerId: "credential",
    accountId: user.id,
    password: await ctx.password.hash(password),
  });

  if (asked)
    await c.env.DB.prepare("UPDATE user SET marketing_asked_at = ? WHERE id = ?")
      .bind(Date.now(), user.id)
      .run();

  const signIn = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
  const res = c.json({ id: user.id }, signIn.ok ? 201 : 502);
  for (const cookie of signIn.headers.getSetCookie()) res.headers.append("set-cookie", cookie);
  return res;
}
