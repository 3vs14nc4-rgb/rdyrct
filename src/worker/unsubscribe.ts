// Plain HTML from the Worker, not the SPA: no sign-in, cookie or script, in a self-hosted copy too. The page only turns lists off: the token is in an email,
// and email can be forwarded. A scanner or link preview fetches every URL, so GET changes nothing and POST does (form, or a mail client RFC 8058 one-click).
// A box for a list the person is not on is ignored, so a forged form cannot opt anyone in.
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import * as v from "valibot";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./db/schema";
import type { AppEnv, DB } from "./env";
import { escapeHtml } from "./email-html";
import { rateLimitAllows } from "./rate-limit";
import {
  UNSUBSCRIBE_PATH,
  consentColumns,
  marketingState,
  marketingStateOf,
  setMarketing,
  unsubscribeUser,
  verifyUnsubscribeToken,
} from "./marketing";
import {
  MARKETING_LIST_LABELS,
  MARKETING_LISTS,
  type MarketingList,
  type MarketingState,
} from "@/shared/types";

export const unsubscribeRoutes = new Hono<AppEnv>();

const STYLE = `
:root{color-scheme:light dark;--bg:#eef2ec;--surface:#fff;--surface-2:#e2eae0;--border:#c9d4c6;--text:#1a2b22;--muted:#43584b;--accent:#a63d22;--on-accent:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#0f1713;--surface:#17211b;--surface-2:#1f2c23;--border:#33463a;--text:#edf4ee;--muted:#bccabd;--accent:#f0916a;--on-accent:#0f1713}}
*{box-sizing:border-box}
body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:16px;background:var(--bg);color:var(--text);font:15px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
main{width:100%;max-width:440px;padding:28px 24px 24px;background:var(--surface);border:1px solid var(--border);border-radius:14px}
p.brand{margin:0 0 20px;font-weight:800;font-size:17px;letter-spacing:-0.02em}
h1{margin:0 0 6px;font-size:20px;line-height:1.3;text-wrap:balance}
p{margin:0 0 16px;color:var(--muted)}
p:last-child{margin-bottom:0}
fieldset{margin:0 0 20px;padding:4px;border:1px solid var(--border);border-radius:12px}
legend{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
label.list{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 12px;border-radius:8px;cursor:pointer}
label.list+label.list{box-shadow:inset 0 1px 0 var(--border);border-radius:0 0 8px 8px}
label.list:first-of-type{border-radius:8px 8px 0 0}
label.list:only-of-type{border-radius:8px}
div.off{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:56px;padding:8px 16px}
div.off+div.off{box-shadow:inset 0 1px 0 var(--border)}
div.off span{display:flex;flex-direction:column;gap:1px}
div.off b{font-weight:600}
div.off small{color:var(--muted);font-size:13px}
div.off em{flex:none;color:var(--muted);font-size:13px;font-style:normal}
section.offs{margin:24px 0 0;padding:4px 0 0;border-top:1px solid var(--border)}
section.offs h2{margin:12px 0 4px;font-size:15px;line-height:1.4}
section.offs .rows{margin:0 0 8px}
section.offs p{margin:0;font-size:14px}
@media (hover:hover){label.list:hover{background:var(--surface-2)}}
label.list span{display:flex;flex-direction:column;gap:1px}
label.list b{font-weight:600}
label.list small{color:var(--muted);font-size:13px}
input[type=checkbox]{flex:none;width:20px;height:20px;margin:0;accent-color:var(--accent);cursor:pointer}
.actions{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
button,a.button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 20px;border:0;border-radius:8px;background:var(--accent);color:var(--on-accent);font:inherit;font-weight:600;text-decoration:none;cursor:pointer}
button.quiet{padding:0 4px;background:none;color:var(--muted);font-size:14px;font-weight:400;text-decoration:underline;text-underline-offset:3px}
@media (hover:hover){button.quiet:hover{color:var(--text)}}
button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
a{color:var(--text);text-underline-offset:3px}
p.change{display:flex;align-items:center;min-height:44px;margin:4px 0 0}
`;

function page(status: 200 | 400 | 413 | 429, title: string, body: string): Response {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title><style>${STYLE}</style></head><body data-page="unsubscribe"><main><p class="brand">EliLink</p>${body}</main></body></html>`;
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      // The token is in the URL: nothing may keep the page or its address.
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}

const invalid = () =>
  page(
    400,
    "Link inválido",
    `<h1>Este link não é válido</h1><p>Copie o link inteiro do e-mail, ou desligue estes e-mails em Configurações depois de entrar.</p>`,
  );

// Per token, before the token is checked: the page is public, so this bounds how often a link can make us verify it or touch D1. Not per caller:
// a mail provider sends many one-click requests from a few addresses, and a 429 would lose a real unsubscribe.
unsubscribeRoutes.use("*", async (c, next) => {
  const token = c.req.query("t");
  if (!token) return next();
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)),
  );
  const link = [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
  const allowed = await rateLimitAllows(c.env, "auth", `unsubscribe:${link}`, {
    group: "unsubscribe",
    method: c.req.method,
  });
  if (allowed) return next();
  c.get("log")?.set({ unsubscribe: { rateLimited: true } });
  const res = page(
    429,
    "Tente de novo em instantes",
    `<h1>Tentativas demais</h1><p>Espere um minuto e abra o link do e-mail de novo.</p>`,
  );
  res.headers.set("retry-after", "60");
  return res;
});

// Anything bigger than the form or a one-click request is refused before it is read.
const UNSUBSCRIBE_BODY_LIMIT = 4 * 1024;

unsubscribeRoutes.use(
  "*",
  bodyLimit({
    maxSize: UNSUBSCRIBE_BODY_LIMIT,
    onError: () =>
      page(
        413,
        "Não salvo",
        `<h1>Não foi possível salvar</h1><p>Abra o link do e-mail de novo.</p>`,
      ),
  }),
);

const LIST_HINTS = {
  news: "Recursos novos e dicas",
  offers: "Promoções nos planos pagos",
} satisfies Record<MarketingList, string>;

const ACCOUNT_MAIL = "Os e-mails da conta, como os códigos de acesso, continuam chegando.";

const selfUrl = (token: string) => `${UNSUBSCRIBE_PATH}?t=${encodeURIComponent(token)}`;

const listsFrom = (first: MarketingList) => [
  first,
  ...MARKETING_LISTS.filter((list) => list !== first),
];

function listRow(list: MarketingList): string {
  return `<label class="list"><input type="checkbox" name="${list}" value="on" checked><span><b>${MARKETING_LIST_LABELS[list]}</b><small>${LIST_HINTS[list]}</small></span></label>`;
}

function offRow(list: MarketingList): string {
  return `<div class="off"><span><b>${MARKETING_LIST_LABELS[list]}</b><small>${LIST_HINTS[list]}</small></span><em>Desligado</em></div>`;
}

function offSection(lists: MarketingList[]): string {
  if (lists.length === 0) return "";
  const how =
    lists.length === 1
      ? `Para receber, ligue em <a href="/settings">Configurações</a> depois de entrar.`
      : `Para receber, ligue em <a href="/settings">Configurações</a> depois de entrar.`;
  return `<section class="offs" aria-labelledby="offs-heading"><h2 id="offs-heading">Você não recebe</h2><div class="rows">${lists.map(offRow).join("")}</div><p>${how}</p></section>`;
}

function nowGets(state: MarketingState): string {
  if (state.news && state.offers) return "Você recebe as novidades e as ofertas.";
  if (state.news) return "Você recebe só as novidades.";
  if (state.offers) return "Você recebe só as ofertas.";
  return `Você não vai receber nenhum e-mail do EliLink. ${ACCOUNT_MAIL}`;
}

unsubscribeRoutes.get("/", async (c) => {
  const token = c.req.query("t") ?? "";
  const named = await verifyUnsubscribeToken(c.env, token);
  if (!named) return invalid();
  const state = await marketingState(drizzle(c.env.DB, { schema }), named.userId);
  const lists = listsFrom(named.list);
  const on = lists.filter((list) => state[list]);
  const off = lists.filter((list) => !state[list]);
  if (on.length === 0) {
    const title = "Você não recebe e-mails do EliLink";
    return page(200, title, `<h1>${title}</h1><p>${ACCOUNT_MAIL}</p>${offSection(off)}`);
  }
  const title = "Parar os e-mails do EliLink";
  return page(
    200,
    title,
    `<h1>${title}</h1><p>Desmarque uma lista para parar de recebê-la. ${ACCOUNT_MAIL}</p><form method="post" action="${escapeHtml(selfUrl(token))}"><fieldset><legend>Listas que você recebe</legend>${on.map(listRow).join("")}</fieldset><div class="actions"><button type="submit" name="action" value="save">Salvar</button><button type="submit" name="action" value="all" class="quiet">Cancelar todas</button></div></form>${offSection(off)}`,
  );
});

// A one-click body has none of the form fields, which tells the two apart.
const formSchema = v.object({
  action: v.optional(v.picklist(["save", "all"])),
  news: v.optional(v.literal("on")),
  offers: v.optional(v.literal("on")),
});

type Wanted =
  | { kind: "save"; keep: Record<MarketingList, boolean> }
  | { kind: "off"; from: MarketingList | "all" };

function wantedOf(
  form: v.InferOutput<typeof formSchema>,
  list: MarketingList,
  scope: string | undefined,
): Wanted {
  if (form.action === "save") {
    return { kind: "save", keep: { news: form.news === "on", offers: form.offers === "on" } };
  }
  if (form.action === "all" || scope === "all") return { kind: "off", from: "all" };
  return { kind: "off", from: list };
}

async function applyWanted(
  db: DB,
  userId: string,
  wanted: Wanted,
): Promise<{ found: boolean; changed: boolean; state: MarketingState }> {
  const [row] = await db.select(consentColumns).from(schema.user).where(eq(schema.user.id, userId));
  if (!row)
    return { found: false, changed: false, state: { news: false, offers: false, asked: false } };
  const before = marketingStateOf(row);
  if (wanted.kind === "off") {
    const changed = await unsubscribeUser(db, userId, wanted.from);
    return { found: true, changed, state: changed ? await marketingState(db, userId) : before };
  }
  // Only a list that is on and was unticked is written: one left on keeps its opt-in time and source.
  const stop = (list: MarketingList) => (before[list] && !wanted.keep[list] ? false : undefined);
  const answer = { source: "settings" as const, news: stop("news"), offers: stop("offers") };
  if (before.asked && answer.news === undefined && answer.offers === undefined)
    return { found: true, changed: false, state: before };
  const { applied, state } = await setMarketing(db, userId, answer);
  return { found: applied, changed: applied, state };
}

unsubscribeRoutes.post("/", async (c) => {
  const log = c.get("log");
  const token = c.req.query("t") ?? "";
  const named = await verifyUnsubscribeToken(c.env, token);
  if (!named) {
    log?.set({ unsubscribe: { valid: false } });
    return invalid();
  }
  const parsed = v.safeParse(formSchema, await c.req.parseBody().catch(() => ({})));
  if (!parsed.success) {
    log?.set({ unsubscribe: { valid: true, form: "invalid" } });
    return page(
      400,
      "Não salvo",
      `<h1>Não foi possível salvar</h1><p><a href="${escapeHtml(selfUrl(token))}">Abra a página de novo</a> e escolha suas listas.</p>`,
    );
  }
  const wanted = wantedOf(parsed.output, named.list, c.req.query("scope"));
  const db = drizzle(c.env.DB, { schema });
  const { found, changed, state } = await applyWanted(db, named.userId, wanted);
  log?.set({ unsubscribe: { valid: true, list: named.list, wanted, found, changed } });
  // Only a change is audited: the link is public and never expires, so a repeat must cost no write.
  if (changed)
    log?.audit({
      action: "marketing.unsubscribe",
      actor: { type: "user", id: named.userId },
      target: { type: "user", id: named.userId },
      outcome: "success",
    });
  const stillGets = state.news || state.offers;
  const heading = wanted.kind === "save" && stillGets ? "Salvo" : "Inscrição cancelada";
  const next = stillGets
    ? `<p class="change"><a href="${escapeHtml(selfUrl(token))}">Parar mais e-mails</a></p>`
    : `<p>Para voltar a receber, ligue em <a href="/settings">Configurações</a> depois de entrar.</p>`;
  return page(200, heading, `<h1>${heading}</h1><p>${nowGets(state)}</p>${next}`);
});
