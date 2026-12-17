import { settle } from "../../lib/route-preload";
import { useMemo, useState } from "react";
import { useHeld } from "@/app/lib/use-held";
import * as v from "valibot";
import { ArrowRight } from "@/app/ui/icons";
import { keepPreviousData, queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { useDebounced } from "../../lib/use-debounced";
import {
  adminOrgsQuery,
  adminUsersQuery,
  useAdminOrgsData,
  useAdminUsersData,
} from "../../lib/admin-data";
import { Button } from "../../ui/button";
import { Select } from "../../ui/field";
import { Helptip, LoadError, Table, Td, Th } from "../../ui/misc";
import { Dialog } from "../../ui/dialog";
import { SortTh } from "../../ui/sort-th";
import { sortRows } from "../../lib/sort";
import { AdminAuditRowsSkeleton } from "../../components/skeletons";
import { relativeDate } from "../../lib/dates";
import { SearchInput } from "./search-input";
import { FilterBar, PHONE, SectionHeading } from "./admin-kit";
import { CursorPager } from "../../ui/pagination";
import type { AdminActionRow, JsonValue, Sort } from "@/shared/types";
import { lookup } from "@/shared/lookup";
import { OverflowTip } from "@/app/ui/overflow-tip";
import { Tooltip } from "@/app/ui/tooltip";

const PAGE_SIZE = 25;

const WHEN = new Intl.DateTimeFormat("pt-BR", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const WHEN_FULL = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "medium",
  timeStyle: "medium",
  hourCycle: "h23",
});

const jsonValue: v.GenericSchema<JsonValue> = v.lazy(() =>
  v.union([
    v.string(),
    v.number(),
    v.boolean(),
    v.null(),
    v.array(jsonValue),
    v.record(v.string(), jsonValue),
  ]),
);
const detailSchema = v.record(v.string(), jsonValue);
type Detail = v.InferOutput<typeof detailSchema>;

function parseDetail(raw: string | null): Detail {
  if (!raw) return {};
  try {
    const parsed = v.safeParse(detailSchema, JSON.parse(raw));
    return parsed.success ? parsed.output : { detail: raw };
  } catch {
    return { detail: raw };
  }
}

const text = (value: JsonValue | undefined): string | null =>
  value === undefined || value === null
    ? null
    : Array.isArray(value) || v.is(v.record(v.string(), jsonValue), value)
      ? JSON.stringify(value)
      : String(value);

interface Entry extends AdminActionRow {
  who: string;
  target: string;
  fields: Detail;
}

function useNames() {
  const users = useAdminUsersData();
  const orgs = useAdminOrgsData();
  return useMemo(
    () => ({
      user: new Map((users.data ?? []).map((u) => [u.id, u])),
      org: new Map((orgs.data ?? []).map((o) => [o.id, o.name])),
    }),
    [users.data, orgs.data],
  );
}

type Names = ReturnType<typeof useNames>;

function who(entry: AdminActionRow, names: Names): string {
  if (entry.actorUserId === "system") return "Sistema";
  if (entry.actorUserId === "polar") return "Polar";
  return names.user.get(entry.actorUserId)?.name || entry.actorEmail || "Conta excluída";
}

const capitalized = (word: string) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`;

function target(entry: AdminActionRow, fields: Detail, names: Names): string {
  const slug = text(fields.slug);
  const base = (() => {
    switch (entry.targetType) {
      case "link":
      case "anon_link":
        return slug ? `/${slug}` : entry.targetId;
      case "user":
        return names.user.get(entry.targetId)?.email ?? text(fields.email) ?? "Conta excluída";
      case "org":
        return names.org.get(entry.targetId) ?? text(fields.name) ?? "Organização excluída";
      case "report":
        return slug ? `Denúncia de /${slug}` : "Uma denúncia";
      default:
        return entry.targetId;
    }
  })();
  const plan = text(fields.plan);
  if (plan) return `${base} · ${capitalized(plan)}`;
  const from = text(fields.from);
  const to = text(fields.to);
  return from && to ? `${base} · ${capitalized(from)} para ${capitalized(to)}` : base;
}

const ACTION_WORDS = {
  "link.suspend": "Link suspenso",
  "link.unsuspend": "Link restaurado",
  "link.delete": "Link excluído",
  "link.rescore": "Destino conferido de novo",
  "link.warn": "Aviso mostrado",
  "link.unwarn": "Aviso removido",
  "org.suspend_links": "Links da organização suspensos",
  "org.unsuspend_links": "Links da organização restaurados",
  "org.delete": "Organização excluída",
  "org.reviewed": "Organização revisada",
  "org.abuse": "Organização retida por abuso",
  "host.block": "Host bloqueado",
  "host.unblock": "Host desbloqueado",
  "report.dismiss": "Denúncia descartada",
  "user.ban": "Usuário banido",
  "user.unban": "Usuário desbanido",
  "user.delete": "Usuário excluído",
  "user.comp_grant": "Cortesia concedida",
  "user.comp_revoke": "Cortesia revogada",
  "plan.change": "Plano alterado",
  "anon_link.delete": "Link anônimo excluído",
  "link.create": "Link criado",
  "link.update": "Link editado",
  "invite.create": "Convite enviado",
  "invite.revoke": "Convite cancelado",
  "user.login": "Entrada na conta",
  "bio.save": "Página link-na-bio salva",
  "bio.delete": "Página link-na-bio apagada",
  "template.save": "Modelo salvo",
  "template.delete": "Modelo apagado",
  "tracking.update": "Pixel e webhook alterados",
} as const;

/** Filtro por ação exata, como a API aceita; a busca e a página também vão ao servidor. */
const ACTION_OPTIONS = [
  { id: "", label: "Todas as ações" },
  ...Object.entries(ACTION_WORDS)
    .map(([id, label]) => ({ id, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR")),
];

const auditQuery = (action: string, q: string, page: number) =>
  queryOptions<AdminActionRow[]>({
    queryKey: ["admin", "audit", action, q, page],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
      if (action) params.set("action", action);
      if (q) params.set("q", q);
      return api(`/admin/audit?${params.toString()}`);
    },
    placeholderData: keepPreviousData,
  });

const MONO_FIELD = /(^id$|Id$|_id$|slug|destination|email|host|url)/i;

const FIELD_LABELS = new Map(
  Object.entries({
    link: "Link",
    "anon link": "Link anônimo",
    user: "Usuário",
    org: "Organização",
    report: "Denúncia",
    slug: "Slug",
    email: "E-mail",
    name: "Nome",
    plan: "Plano",
    from: "De",
    to: "Para",
    reason: "Motivo",
    host: "Host",
    destination: "Destino",
    detail: "Detalhe",
    title: "Título",
    domain: "Domínio",
    note: "Observação",
  }),
);

const fieldLabel = (key: string) => {
  const words = key.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ");
  const known = FIELD_LABELS.get(words.toLowerCase());
  if (known) return known;
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
};

function EntryDialog({ entry: current, onClose }: { entry: Entry | null; onClose: () => void }) {
  const entry = useHeld(current);
  const facts: [string, string, boolean][] = entry
    ? [
        ["Quando", WHEN_FULL.format(entry.createdAt), false],
        ["Quem", entry.actorEmail ? `${entry.who} · ${entry.actorEmail}` : entry.who, false],
        ["Ação", entry.action, true],
        ["Alvo", entry.target, false],
        [`${fieldLabel(entry.targetType)} (id)`, entry.targetId, true],
        ...Object.entries(entry.fields).map(([key, value]): [string, string, boolean] => [
          fieldLabel(key),
          text(value) ?? "nenhum",
          MONO_FIELD.test(key),
        ]),
        ["Id do registro", entry.id, true],
      ]
    : [];
  return (
    <Dialog
      open={!!current}
      onOpenChange={(open) => !open && onClose()}
      title={entry ? (lookup(ACTION_WORDS, entry.action) ?? entry.action) : "Registro"}
    >
      <dl className="grid grid-cols-[minmax(0,7rem)_1fr] gap-x-4 gap-y-2.5 text-sm">
        {facts.map(([label, value, mono]) => (
          <div key={label} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd className={mono ? "font-mono text-xs/5 break-all" : "break-words"}>{value}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}

function AuditTable({
  rows,
  sort,
  onSort,
  onOpen,
}: {
  rows: Entry[];
  sort: Sort;
  onSort: (s: Sort) => void;
  onOpen: (entry: Entry) => void;
}) {
  return (
    <Table fixed minWidth={`sm:min-w-[44rem] ${PHONE.table}`}>
      <thead className={PHONE.head}>
        <tr>
          <SortTh
            label="Quando"
            sortKey="createdAt"
            sort={sort}
            onSort={onSort}
            className="w-[19%]"
          />
          <SortTh label="Quem" sortKey="who" sort={sort} onSort={onSort} className="w-[20%]" />
          <SortTh label="Ação" sortKey="action" sort={sort} onSort={onSort} className="w-[19%]" />
          <SortTh label="Alvo" sortKey="target" sort={sort} onSort={onSort} />
          <Th className="w-12 px-2">
            <span className="sr-only">Detalhes</span>
          </Th>
        </tr>
      </thead>
      <tbody className={PHONE.body}>
        {rows.map((entry) => (
          // react-doctor-disable-next-line react-doctor/click-events-have-key-events -- the row's arrow button is the keyboard path.
          <tr
            key={entry.id}
            onClick={() => onOpen(entry)}
            className={`cursor-pointer ${PHONE.row}`}
          >
            <Td className={PHONE.main}>
              <span className="flex flex-col gap-0.5 leading-tight whitespace-nowrap">
                <span className="text-sm first-letter:uppercase">
                  {relativeDate(entry.createdAt)}
                </span>
                <span className="tnum text-xs text-muted">{WHEN.format(entry.createdAt)}</span>
              </span>
            </Td>
            <Tooltip content={entry.actorEmail}>
              <Td className={`truncate ${PHONE.meta} max-sm:before:content-none`}>{entry.who}</Td>
            </Tooltip>
            <Td className={`truncate font-mono text-xs ${PHONE.meta}`}>{entry.action}</Td>
            <OverflowTip content={entry.target}>
              <Td className="truncate text-sm text-muted max-sm:order-3 max-sm:w-full max-sm:border-0 max-sm:p-0">
                {entry.target}
              </Td>
            </OverflowTip>
            <Td className={`px-2 text-right ${PHONE.menu}`}>
              <button
                type="button"
                aria-label={`Abrir registro: ${entry.action}, ${entry.target}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onOpen(entry);
                }}
                className="grid size-8 cursor-pointer place-items-center rounded-md text-placeholder transition-[color,background-color,scale] duration-150 ease-out active:scale-[0.96] [@media(hover:hover)]:group-hover/row:text-text"
              >
                <ArrowRight size={14} />
              </button>
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

export const preload = (qc: QueryClient) =>
  settle([
    qc.ensureQueryData(auditQuery("", "", 0)),
    qc.ensureQueryData(adminUsersQuery),
    qc.ensureQueryData(adminOrgsQuery),
  ]);

export function AdminAuditPage() {
  const names = useNames();
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("");
  const [sort, setSort] = useState<Sort>({ key: "createdAt", dir: -1 });
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<Entry | null>(null);
  const q = useDebounced(query.trim());
  const { data, isPending, isError, isFetching, refetch } = useQuery(auditQuery(action, q, page));

  const entries = useMemo<Entry[]>(
    () =>
      (data ?? []).map((row) => {
        const fields = parseDetail(row.detail);
        return { ...row, fields, who: who(row, names), target: target(row, fields, names) };
      }),
    [data, names],
  );

  // A página vem do servidor já filtrada; ordenar aqui ordena só esta página.
  const rows = sortRows(entries, sort, {
    createdAt: (e) => e.createdAt,
    who: (e) => e.who.toLowerCase(),
    action: (e) => e.action,
    target: (e) => e.target.toLowerCase(),
  });
  const filtered = !!q || !!action;

  return (
    <div>
      <SectionHeading>Registro de auditoria</SectionHeading>
      <div className="flex flex-col gap-4">
        <FilterBar>
          <div className="flex min-w-0 items-center gap-2">
            <Select
              aria-label="Filtrar o registro de auditoria por ação"
              value={action}
              onChange={(e) => {
                setAction(e.target.value);
                setPage(0);
              }}
              wrapperClass="w-56 max-w-[70vw]"
            >
              {ACTION_OPTIONS.map((option) => (
                <option key={option.id || "todas"} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
            <Helptip
              text="Quem fez o quê na plataforma inteira. Busque por e-mail, ação ou detalhe; filtre por uma ação."
              label="Ajuda: Registro de auditoria"
            />
          </div>
          <SearchInput
            value={query}
            onChange={(value) => {
              setQuery(value);
              setPage(0);
            }}
            placeholder="Buscar autor ou alvo"
            label="Buscar no registro de auditoria"
          />
        </FilterBar>

        {isPending ? (
          <AdminAuditRowsSkeleton />
        ) : isError ? (
          <LoadError
            title="Não deu para carregar o registro de auditoria"
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
        ) : rows.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm text-muted">
              {page > 0
                ? "Nada mais por aqui."
                : filtered
                  ? "Nada registrado corresponde a isso."
                  : "Nada registrado ainda."}
            </p>
            {page > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                Voltar
              </Button>
            )}
          </div>
        ) : (
          <>
            <AuditTable rows={rows} sort={sort} onSort={setSort} onOpen={setOpen} />
            <CursorPager
              page={page}
              pageSize={PAGE_SIZE}
              rows={rows.length}
              hasNext={rows.length === PAGE_SIZE}
              onBack={() => setPage((p) => Math.max(0, p - 1))}
              onNext={() => setPage((p) => p + 1)}
            />
          </>
        )}

        <p className="text-xs text-muted">Os registros nunca são editados nem removidos.</p>
      </div>
      <EntryDialog entry={open} onClose={() => setOpen(null)} />
    </div>
  );
}
