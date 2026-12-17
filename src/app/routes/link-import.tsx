/** Import from another service (#383). Rows go to the Worker in chunks, first checked, then stored for a workflow.
 * Closing the page changes nothing: coming back shows how far it got. */
import { IconFileSpreadsheet, IconLink } from "@tabler/icons-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
  type Ref,
} from "react";
import { Link } from "@tanstack/react-router";
import { IconUpload } from "@tabler/icons-react";
import {
  CHECK_CHUNK_ROWS,
  IMPORT_SERVICES,
  chunkRows,
  detectColumns,
  hostsOf,
  isComplete,
  parseCsv,
  readRows,
  type ColumnMap,
  type ImportRow,
  type ImportServiceId,
  type ImportVerdict,
  type LinkImportDTO,
  type ReadResult,
  type UnreadableRow,
} from "@/shared/link-import";
import type { DomainDTO, OrgRole } from "@/shared/types";
import { api, ApiError } from "../lib/api";
import {
  useConfig,
  useDomainMutations,
  useDomains,
  useLinkImport,
  useLinkQuotaUsage,
} from "../lib/hooks";
import { useOrgLimits } from "../lib/org-limits";
import { useImportHistory, tableDate } from "../lib/links-data";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "../ui/button";
import { buttonClass } from "../ui/button-class";
import { Select } from "../ui/field";
import { MenuSelect } from "../ui/menu";
import { PageHeader, Table, Td, Th } from "../ui/misc";
import { BusyContent } from "../ui/spinner";
import { Segmented } from "../ui/segmented";
import { useToast } from "../ui/toast";
import { Check, ChevronDown } from "../ui/icons";
import { cn } from "../ui/cn";
import { LockedPanel } from "../components/over-limit";
import { NoOrgState } from "../components/no-org";
import { DnsRecords, RecordLine } from "../components/dns-records";
import { LiveStatus } from "../ui/live-status";
import { copyToClipboard } from "../lib/clipboard";

const TITLE = "Importar links";
const SUB = "Traga links de outro encurtador. Cada um mantém seu slug.";

const SERVICE_TABS = [
  { id: "bitly", label: "Bitly", icon: IconLink },
  { id: "shortio", label: "Short.io", icon: IconLink },
  { id: "rebrandly", label: "Rebrandly", icon: IconLink },
  { id: "dub", label: "Dub", icon: IconLink },
  { id: "csv", label: "CSV", icon: IconFileSpreadsheet },
] as const satisfies readonly {
  id: ImportServiceId;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
}[];

const MAX_ROWS = 20_000;

/** A link on the service's own short domain (bit.ly) cannot keep it, so it lands on one of the org's own. */
const SERVICE_HOSTS = new Set([
  "bit.ly",
  "bitly.com",
  "j.mp",
  "short.io",
  "short.gy",
  "rebrand.ly",
  "rb.gy",
  "dub.sh",
  "dub.co",
  "dub.link",
]);

const KEEP = "keep";

export function LinkImportPage() {
  const { org } = useOrgLimits();
  if (!org) return <NoOrgState />;
  if (org.plan === "free")
    return (
      <>
        <PageHeader title={TITLE} sub={SUB} />
        <LockedPanel
          title="Importar links é um recurso pago"
          reason="Traga seus links do Short.io, Bitly, Rebrandly ou Dub com as URLs curtas inalteradas. Cada um mantém o próprio slug no seu domínio, o que precisa de um plano pago."
        />
      </>
    );
  if (org.role === "viewer" || org.locked)
    return (
      <>
        <PageHeader title={TITLE} sub={SUB} />
        <LockedPanel
          title={
            org.locked
              ? "Esta organização é somente leitura"
              : "Visualizadores não podem importar links"
          }
          reason={
            org.locked
              ? "Importar adiciona links, e uma organização somente leitura não aceita novos. Você ainda pode exportar os links dela em Links."
              : "Peça a um dono ou administrador desta organização para importar, ou para tornar você membro."
          }
        />
      </>
    );
  return <ImportPage orgId={org.id} role={org.role} />;
}

interface FileState {
  name: string;
  table: string[][];
  map: ColumnMap | null;
  hasHeader: boolean;
}

function ImportPage({ orgId, role }: { orgId: string; role: OrgRole }) {
  const current = useLinkImport(orgId);
  const [switching, setSwitching] = useState(false);
  const job = current.data?.import;
  const live = job && job.status !== "uploading" ? job : null;
  const domains = useDomains(orgId, role === "owner" || role === "admin");
  const servedHere = new Set(
    (domains.data ?? [])
      .filter((d) => d.status === "active" && d.validation !== "txt")
      .map((d) => d.hostname),
  );
  const dnsDone = !!live && live.hosts.length > 0 && live.hosts.every((h) => servedHere.has(h));

  return (
    <>
      <PageHeader title={TITLE} sub={SUB} />
      <div className="flex flex-col gap-6">
        {live ? (
          switching ? (
            <SwitchStep
              orgId={orgId}
              hosts={live.hosts}
              serviceName={serviceNameOf(live.service)}
            />
          ) : (
            <JobView
              orgId={orgId}
              job={live}
              onNext={dnsDone ? undefined : () => setSwitching(true)}
            />
          )
        ) : (
          !current.isPending && <ImportForm orgId={orgId} role={role} />
        )}
        <PastImports orgId={orgId} shown={live?.id} />
      </div>
    </>
  );
}

const serviceNameOf = (id: string | null) =>
  IMPORT_SERVICES.find((s) => s.id === id)?.name ?? "seu serviço antigo";

function readFile(file: FileState | null): ReadResult {
  if (!file?.map) return { rows: [], unreadable: [] };
  const body = file.hasHeader ? file.table.slice(1) : file.table;
  return readRows(body, file.map, file.hasHeader ? 2 : 1);
}

const LIST_CARD =
  "flex flex-col overflow-hidden rounded-xl bg-surface smooth-shadow-ring-xs [&>*+*]:shadow-[inset_0_1px_0_var(--border)]";

function Section({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-4 rounded-xl bg-surface p-4 smooth-shadow-ring-xs sm:p-5",
        className,
      )}
    >
      <h2 className="text-base font-semibold text-balance">{title}</h2>
      {children}
    </section>
  );
}

function Nav({ next }: { next: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-end gap-3 pt-1">{next}</div>;
}

type CheckState =
  | { kind: "idle" }
  | { kind: "checking"; done: number; total: number }
  | { kind: "checked"; verdicts: ImportVerdict[]; room: number | null }
  | { kind: "failed"; message: string };

type FormError = { at: "file" | "rows"; message: string } | null;

/** Rows on the service's own domain move to the org's default. Rows on a host the org lacks stay out with the reason.
 * Members cannot list domains, so all of theirs go and the check names the missing hosts. */
type HostPlan =
  | { kind: "domain"; domain: DomainDTO }
  | { kind: "unknown" }
  | { kind: "missing" }
  | { kind: "locked" }
  | { kind: "service"; onto: string | null }
  | { kind: "skipped" };

function planHost(
  host: string,
  skipped: Set<string>,
  byHost: Map<string, DomainDTO> | null,
  fallback: string | null,
): HostPlan {
  if (skipped.has(host)) return { kind: "skipped" };
  if (SERVICE_HOSTS.has(host))
    return { kind: "service", onto: fallback && !skipped.has(fallback) ? fallback : null };
  if (!byHost) return { kind: "unknown" };
  const domain = byHost.get(host);
  if (!domain) return { kind: "missing" };
  // Beyond the plan after a downgrade: no new links, so rows stay out with the reason.
  return domain.lockedAt ? { kind: "locked" } : { kind: "domain", domain };
}

const sends = (plan: HostPlan | undefined) =>
  plan?.kind === "domain" || plan?.kind === "unknown" || (plan?.kind === "service" && !!plan.onto);

const needsRecords = (plan: HostPlan | undefined) =>
  plan?.kind === "domain" && plan.domain.validation === "txt" && plan.domain.status !== "active";

function useCheck(orgId: string, rows: ImportRow[]): CheckState {
  const [check, setCheck] = useState<CheckState>({ kind: "idle" });
  useEffect(() => {
    if (!rows.length) {
      setCheck({ kind: "idle" });
      return;
    }
    let current = true;
    setCheck({ kind: "checking", done: 0, total: rows.length });
    void sendChunks(`/orgs/${orgId}/link-import/check`, rows, (done) => {
      if (current) setCheck({ kind: "checking", done, total: rows.length });
    })
      .then((result) => {
        if (current) setCheck({ kind: "checked", verdicts: result.verdicts, room: result.room });
      })
      .catch((e: Error) => {
        if (current)
          setCheck({
            kind: "failed",
            message: e instanceof ApiError ? e.message : "Não deu para conferir o arquivo",
          });
      });
    return () => {
      current = false;
    };
  }, [orgId, rows]);
  return check;
}

interface Tally {
  now: number;
  following: number;
  exists: number;
  leftOut: number;
  refused: number;
  over: number;
}

// react-doctor-disable-next-line react-doctor/no-high-complexity-react-function -- one form across the file, its domains and the counts; split tracked in #422.
function ImportForm({ orgId, role }: { orgId: string; role: OrgRole }) {
  const { limits, activeDomains } = useOrgLimits();
  const quota = useLinkQuotaUsage(orgId);
  const toast = useToast();
  const qc = useQueryClient();
  const [service, setService] = useState<ImportServiceId>("bitly");
  const [file, setFile] = useState<FileState | null>(null);
  const [into, setInto] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [error, setError] = useState<FormError>(null);
  const [sending, setSending] = useState<{ done: number; total: number } | null>(null);
  const dropRef = useRef<HTMLLabelElement>(null);

  const read = useMemo(() => readFile(file), [file]);
  const { target, keep, plans, rows } = useHostPlans(orgId, role, read, into, skipped);
  const check = useCheck(orgId, rows);
  const roomLeft = Math.max(0, limits.links - (quota.data?.count ?? 0));
  const { tally, ready, fits, room, problems } = tallyOf(read, rows, check, roomLeft, (host) => {
    const plan = plans.get(host);
    return keep && plan?.kind === "domain" && plan.domain.status !== "active";
  });

  const choose = async (picked: File | undefined) => {
    if (!picked) return;
    const opened = openTable(picked.name, parseCsv(await picked.text()));
    setSkipped([]);
    setError("error" in opened ? { at: "file", message: opened.error } : null);
    setFile("error" in opened ? null : opened);
  };

  const submit = async () => {
    const blocked = blockedBy(file, read, check, fits);
    setError(blocked);
    if (blocked?.at === "file") dropRef.current?.focus();
    if (blocked) return;
    const send = ready.slice(0, fits);
    setSending({ done: 0, total: send.length });
    try {
      await upload(orgId, service, send, (done) => setSending({ done, total: send.length }));
      await qc.invalidateQueries({ queryKey: ["link-import", orgId] });
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Algo deu errado", "error");
      setSending(null);
    }
  };

  const serviceName = SERVICE_TABS.find((s) => s.id === service)?.label ?? "CSV";
  const info = IMPORT_SERVICES.find((s) => s.id === service);
  const n = (v: number) => v.toLocaleString("pt-BR");

  if (sending)
    return (
      <Section title="Enviando seus links">
        <Progress done={sending.done} total={sending.total} label="Enviados" />
        <p className="max-w-prose text-sm text-pretty text-muted">
          Mantenha esta página aberta até todos serem enviados. A importação depois continua sem
          ela.
        </p>
      </Section>
    );

  return (
    <Section title="De onde">
      <div className="-mx-1 overflow-x-auto px-1">
        <Segmented
          label="Onde seus links estão agora"
          items={SERVICE_TABS}
          value={service}
          onChange={(id) => setService(id)}
        />
      </div>

      <DropZone
        ref={dropRef}
        serviceName={service === "csv" ? "CSV" : `${serviceName}`}
        file={file}
        found={read.rows.length}
        error={error?.at === "file" ? error.message : undefined}
        onFile={(f) => void choose(f)}
      />
      {info && (
        <Disclosure className="-mt-1" summary={`Como exportar do ${info.name}`}>
          <ol className="flex max-w-prose list-decimal flex-col gap-1 pl-5 text-pretty text-muted">
            {info.steps.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </Disclosure>
      )}
      {file && !file.map && <ColumnPicker file={file} onChange={setFile} />}

      {activeDomains.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span id="into-domain" className="text-xs text-muted">
            Para o domínio
          </span>
          <div className="w-full sm:w-72">
            <MenuSelect
              label="Para o domínio"
              value={target}
              onChange={(value) => setInto(value)}
              options={[
                { value: KEEP, label: "Manter o domínio de cada link" },
                ...activeDomains.map((d) => ({ value: d.hostname, label: d.hostname })),
              ]}
            />
          </div>
        </div>
      )}

      {keep && plans.size > 0 && (
        <FileDomains
          key={file?.name}
          orgId={orgId}
          rows={read.rows}
          plans={plans}
          onSkip={(host, skip) =>
            setSkipped(skip ? [...skipped, host] : skipped.filter((h) => h !== host))
          }
        />
      )}

      <div className="-mx-4 -mb-4 flex flex-col gap-3 px-4 py-4 shadow-[inset_0_1px_0_var(--border)] sm:-mx-5 sm:-mb-5 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <Counts
            check={check}
            tally={tally}
            room={room}
            error={error?.at === "rows" ? error.message : undefined}
            unlimited={limits.links >= 1_000_000}
          />
          <Button
            variant="primary"
            size="sm"
            className="max-sm:h-11 max-sm:w-full"
            onClick={() => void submit()}
          >
            {check.kind === "checked" && fits > 0
              ? `Importar ${n(fits)} ${fits === 1 ? "link" : "links"}`
              : "Importar"}
          </Button>
        </div>
        {check.kind === "checked" && problems.length > 0 && (
          <Disclosure
            summary={`Por que ${problems.length === 1 ? "um link" : `${n(problems.length)} links`} não pode importar`}
          >
            <Problems rows={problems} />
          </Disclosure>
        )}
      </div>
    </Section>
  );
}

const defaultHostOf = (domains: DomainDTO[], defaultId: string | null | undefined) =>
  domains.find((d) => d.id === defaultId)?.hostname ?? domains[0]?.hostname ?? null;

function startingTarget(fileHosts: string[], defaultHost: string | null): string {
  const onlyService = fileHosts.length > 0 && fileHosts.every((h) => SERVICE_HOSTS.has(h));
  return onlyService && defaultHost ? defaultHost : KEEP;
}

function rowsToSend(
  rows: ImportRow[],
  target: string,
  sendKey: string,
  defaultHost: string | null,
): ImportRow[] {
  if (target !== KEEP) return rows.map((row) => ({ ...row, host: target }));
  const send = new Set(sendKey.split(" "));
  const moved = (row: ImportRow) =>
    SERVICE_HOSTS.has(row.host) && defaultHost ? { ...row, host: defaultHost } : row;
  return rows.filter((row) => send.has(row.host)).map(moved);
}

function useHostPlans(
  orgId: string,
  role: OrgRole,
  read: ReadResult,
  into: string | null,
  skipped: string[],
) {
  const { activeDomains, defaultDomainId } = useOrgLimits();
  const fileHosts = useMemo(() => hostsOf(read.rows), [read.rows]);
  const defaultHost = defaultHostOf(activeDomains, defaultDomainId);
  const target = into ?? startingTarget(fileHosts, defaultHost);
  const keep = target === KEEP;

  const canManage = role === "owner" || role === "admin";
  const domains = useDomains(orgId, canManage, 3_000);
  const byHost = canManage ? new Map((domains.data ?? []).map((d) => [d.hostname, d])) : null;
  const skippedSet = new Set(skipped);
  const plans = new Map(
    fileHosts.map((host) => [host, planHost(host, skippedSet, byHost, defaultHost)]),
  );

  const sendKey = keep ? fileHosts.filter((host) => sends(plans.get(host))).join(" ") : "";
  const rows = useMemo(
    () => rowsToSend(read.rows, target, sendKey, defaultHost),
    [read.rows, target, sendKey, defaultHost],
  );
  return { target, keep, fileHosts, plans, rows };
}

function tallyOf(
  read: ReadResult,
  rows: ImportRow[],
  check: CheckState,
  roomLeft: number,
  waits: (host: string) => boolean,
) {
  const verdicts = check.kind === "checked" ? check.verdicts : [];
  const readyLines = new Set(verdicts.filter((v) => v.status === "ready").map((v) => v.line));
  const ready = rows.filter((row) => readyLines.has(row.line));
  const room = check.kind === "checked" && check.room !== null ? check.room : roomLeft;
  const fits = Math.min(room, ready.length);
  const following = ready.slice(0, fits).filter((row) => waits(row.host)).length;
  const problems = problemsOf(rows, verdicts, read.unreadable);
  const tally: Tally = {
    now: fits - following,
    following,
    exists: verdicts.filter((v) => v.status === "exists").length,
    leftOut: read.rows.length - rows.length,
    refused: problems.length,
    over: ready.length - fits,
  };
  return { tally, ready, fits, room, problems };
}

function openTable(name: string, table: string[][]): FileState | { error: string } {
  if (!table.length) return { error: "Esse arquivo não tem linhas" };
  if (table.length - 1 > MAX_ROWS)
    return { error: `Mais de ${MAX_ROWS.toLocaleString("pt-BR")} links` };
  return { name, table, map: detectColumns(table[0]), hasHeader: true };
}

function blockedBy(
  file: FileState | null,
  read: ReadResult,
  check: CheckState,
  fits: number,
): FormError {
  if (!file) return { at: "file", message: "Escolha um arquivo primeiro" };
  if (!read.rows.length) return { at: "file", message: "Nenhum link neste arquivo" };
  if (check.kind === "checking") return { at: "rows", message: "Ainda conferindo o arquivo" };
  if (check.kind === "failed") return { at: "rows", message: check.message };
  if (check.kind !== "checked" || !fits)
    return { at: "rows", message: "Nenhum destes links pode importar" };
  return null;
}

function FileDomains({
  orgId,
  rows,
  plans,
  onSkip,
}: {
  orgId: string;
  rows: ImportRow[];
  plans: Map<string, HostPlan>;
  onSkip: (host: string, skip: boolean) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const hosts = [...plans.keys()];
  const shown = open ?? hosts.find((host) => needsRecords(plans.get(host)));
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted">Os domínios neste arquivo</p>
      <ul className={LIST_CARD}>
        {hosts.map((host) => (
          <li key={host}>
            <HostRow
              orgId={orgId}
              host={host}
              links={rows.filter((r) => r.host === host).length}
              plan={plans.get(host) ?? { kind: "unknown" }}
              open={shown === host}
              onOpen={(show) => setOpen(show ? host : "")}
              onSkip={(skip) => onSkip(host, skip)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Disclosure({
  summary,
  children,
  className,
}: {
  summary: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details className={cn("group text-sm", className)}>
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1 text-xs text-muted [&::-webkit-details-marker]:hidden [@media(hover:hover)]:hover:text-text">
        {summary}
        <ChevronDown
          size={14}
          aria-hidden
          className="shrink-0 transition-transform duration-150 group-open:rotate-180"
        />
      </summary>
      <div className="pt-2">{children}</div>
    </details>
  );
}

function Counts({
  check,
  tally,
  room,
  error,
  unlimited,
}: {
  check: CheckState;
  tally: Tally;
  room: number;
  error?: string;
  unlimited: boolean;
}) {
  const n = (v: number) => v.toLocaleString("pt-BR");
  if (error) return <span className="text-sm text-danger">{error}</span>;
  if (check.kind === "checking")
    return (
      <span className="tnum text-sm text-muted">
        Conferindo {n(check.done)} de {n(check.total)}. Nada é gravado ainda.
      </span>
    );
  if (check.kind === "failed") return <span className="text-sm text-danger">{check.message}</span>;
  if (check.kind === "idle" && !tally.leftOut) {
    if (unlimited) return <span />;
    return (
      <span className="tnum text-sm text-muted">
        Seu plano tem espaço para mais {n(room)} {room === 1 ? "link" : "links"}.
      </span>
    );
  }
  const chips: { key: string; label: ReactNode; value: number; tone?: string }[] = [
    { key: "now", label: "prontos", value: tally.now },
    { key: "following", label: "seguem quando entrar no ar", value: tally.following },
    { key: "exists", label: "já no EliLink", value: tally.exists },
    { key: "left", label: "deixados de fora", value: tally.leftOut },
    { key: "refused", label: "não podem importar", value: tally.refused, tone: "text-danger" },
    {
      key: "over",
      label: (
        <>
          acima do seu plano,{" "}
          <Link to="/billing" className="text-accent [@media(hover:hover)]:hover:underline">
            ver planos
          </Link>
        </>
      ),
      value: tally.over,
      tone: "text-butter",
    },
  ];
  return (
    <ul aria-label="O que esta importação faz" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {chips
        .filter((chip) => chip.value > 0)
        .map((chip) => (
          <li key={chip.key} className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
            <span className={cn("tnum font-semibold", chip.tone)}>{n(chip.value)}</span>
            <span className="text-muted">{chip.label}</span>
          </li>
        ))}
    </ul>
  );
}

function DropZone({
  ref,
  serviceName,
  file,
  found,
  error,
  onFile,
}: {
  ref: Ref<HTMLLabelElement>;
  serviceName: string;
  file: FileState | null;
  found: number;
  error?: string;
  onFile: (file: File | undefined) => void;
}) {
  const [over, setOver] = useState(false);
  return (
    <label
      ref={ref}
      tabIndex={-1}
      className={cn(
        "flex cursor-pointer flex-col items-center gap-2 rounded-xl px-4 py-7 text-center outline-[1.5px] -outline-offset-[1.5px] outline-dashed transition-[background-color,outline-color] duration-150 focus-within:outline-2 focus-within:outline-accent focus-within:outline-solid [@media(hover:hover)]:hover:bg-surface-2/40",
        error ? "outline-danger" : "outline-border",
        over && "bg-surface-2/60 outline-accent",
      )}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        onFile(event.dataTransfer.files[0]);
      }}
    >
      <input
        type="file"
        accept=".csv,.tsv,.txt,text/csv"
        className="sr-only"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "drop-error" : undefined}
        onChange={(event) => onFile(event.target.files?.[0])}
      />
      {file ? (
        <>
          <Check size={20} className="text-accent-2" aria-hidden />
          <span className="font-mono text-sm break-all">{file.name}</span>
          <span className="tnum text-xs text-muted">
            {found.toLocaleString("pt-BR")} {found === 1 ? "link encontrado" : "links encontrados"}.
            Escolha outro arquivo para substituir.
          </span>
        </>
      ) : (
        <>
          <IconUpload size={20} stroke={1.75} className="text-placeholder" aria-hidden />
          <span className="text-sm font-semibold">
            {serviceName === "CSV"
              ? "Solte seu arquivo CSV aqui"
              : `Solte sua exportação do ${serviceName} aqui`}
          </span>
          <span className="text-xs text-muted">
            ou <span className="text-text underline underline-offset-2">escolha um arquivo</span>.
            CSV, até {MAX_ROWS.toLocaleString("pt-BR")} links.
          </span>
        </>
      )}
      {error && (
        <span id="drop-error" className="text-xs text-danger">
          {error}
        </span>
      )}
    </label>
  );
}

function PastImports({ orgId, shown }: { orgId: string; shown?: string }) {
  const history = useImportHistory(orgId);
  const imports = (history.data?.imports ?? []).filter((item) => item.id !== shown);
  if (!imports.length) return null;
  return (
    <Section title="Importações anteriores">
      <ul className="-mt-1 flex flex-col [&>*+*]:shadow-[inset_0_1px_0_var(--border)]">
        {imports.map((item) => {
          const total = item.imported + item.exists;
          const skips = item.failed;
          return (
            <li
              key={item.id}
              className="grid min-h-10 grid-cols-[minmax(0,5.5rem)_1fr_auto] items-center gap-x-3 py-2 text-sm sm:grid-cols-[6rem_1fr_auto_auto]"
            >
              <span className="truncate font-semibold">{serviceTabName(item.service)}</span>
              <span className="tnum truncate text-muted">
                {total.toLocaleString("pt-BR")} {total === 1 ? "link" : "links"}
                {skips ? `, ${skips.toLocaleString("pt-BR")} pulados` : ""}
              </span>
              <span className="tnum text-muted max-sm:hidden">{tableDate(item.finishedAt)}</span>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 whitespace-nowrap",
                  skips ? "text-butter" : "text-accent-2",
                )}
              >
                <span aria-hidden className="size-1.5 rounded-full bg-current" />
                {skips ? "Concluído com pulos" : "Concluído"}
              </span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

const serviceTabName = (id: string) => SERVICE_TABS.find((s) => s.id === id)?.label ?? "CSV";

function ColumnPicker({
  file,
  onChange,
}: {
  file: FileState;
  onChange: (file: FileState) => void;
}) {
  const [draft, setDraft] = useState<ColumnMap>({
    shortUrl: null,
    customShortUrl: null,
    domain: null,
    slug: null,
    destination: null,
    title: null,
  });
  const width = Math.max(...file.table.slice(0, 5).map((row) => row.length));
  const names = Array.from({ length: width }, (_, index) =>
    file.hasHeader && file.table[0][index] ? file.table[0][index] : `Coluna ${index + 1}`,
  );
  const pick = (key: "shortUrl" | "destination" | "title") => (
    <Select
      value={draft[key] ?? ""}
      onChange={(event) =>
        setDraft({ ...draft, [key]: event.target.value === "" ? null : Number(event.target.value) })
      }
    >
      <option value="">{key === "title" ? "Nenhuma" : "Escolha uma coluna"}</option>
      {names.map((name, index) => (
        <option key={`${name}-${index}`} value={index}>
          {name}
        </option>
      ))}
    </Select>
  );
  return (
    <div className="flex flex-col gap-4 rounded-xl bg-surface p-4 smooth-shadow-ring-xs">
      <p className="text-sm font-medium">Não deu para saber qual coluna é qual. Escolha:</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
          URL curta
          {pick("shortUrl")}
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
          Para onde vai
          {pick("destination")}
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
          Título (opcional)
          {pick("title")}
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-accent"
          checked={file.hasHeader}
          onChange={(event) => onChange({ ...file, hasHeader: event.target.checked })}
        />
        A primeira linha nomeia as colunas
      </label>
      <div>
        <Button
          variant="outline"
          size="sm"
          disabled={!isComplete(draft)}
          onClick={() => onChange({ ...file, map: draft })}
        >
          Usar estas colunas
        </Button>
      </div>
    </div>
  );
}

function HostRow({
  orgId,
  host,
  links,
  plan,
  open,
  onOpen,
  onSkip,
}: {
  orgId: string;
  host: string;
  links: number;
  plan: HostPlan;
  open: boolean;
  onOpen: (open: boolean) => void;
  onSkip: (skip: boolean) => void;
}) {
  const records = needsRecords(plan);
  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-[1_1_14rem] flex-col gap-0.5">
          <span title={host} className="truncate font-mono text-sm">
            {host}
          </span>
          <span className="tnum text-xs text-pretty text-muted">
            {links.toLocaleString("pt-BR")} {links === 1 ? "link" : "links"}
            {" · "}
            {hostNote(plan)}
            {records && (
              <>
                {" · "}
                <button
                  type="button"
                  aria-expanded={open}
                  className="cursor-pointer text-accent [@media(hover:hover)]:hover:underline"
                  onClick={() => onOpen(!open)}
                >
                  {open ? "Ocultar registros" : "Mostrar registros"}
                </button>
              </>
            )}
          </span>
        </div>
        <div className="ml-auto">
          <HostAction orgId={orgId} host={host} plan={plan} onSkip={onSkip} />
        </div>
      </div>
      {plan.kind === "service" && !plan.onto && (
        <p className="max-w-prose text-sm text-pretty text-muted">
          Ninguém além do serviço antigo pode apontar {host} para cá, então estes precisam de um
          domínio seu.{" "}
          <Link to="/domains" className="text-accent [@media(hover:hover)]:hover:underline">
            Adicionar um domínio
          </Link>{" "}
          primeiro.
        </p>
      )}
      {records && plan.kind === "domain" && (
        <div
          className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-200 ease-out data-[open=true]:grid-rows-[1fr]"
          data-open={open}
        >
          <div className="flex min-h-0 flex-col gap-2 overflow-hidden" inert={!open}>
            <p className="max-w-prose text-sm text-pretty">
              Adicione estes no seu provedor de DNS. Eles provam que o domínio é seu enquanto seus
              links ainda apontam para o serviço antigo. Deixe o CNAME dele em paz até a importação
              terminar.
            </p>
            <DnsRecords orgId={orgId} domain={plan.domain} showCname={false} />
          </div>
        </div>
      )}
    </div>
  );
}

const HOST_NOTES = {
  missing: "deixado de fora até você adicionar o domínio",
  locked: "deixado de fora, este domínio está além do seu plano",
  skipped: "deixado de fora",
  unknown: "conferido nos seus domínios",
} as const;

function hostNote(plan: HostPlan): string {
  if (plan.kind === "service") return plan.onto ? `muda para ${plan.onto}` : "deixado de fora";
  if (plan.kind !== "domain") return HOST_NOTES[plan.kind];
  if (plan.domain.status === "active") return "respondem na hora";
  if (plan.domain.status === "error")
    return plan.domain.validation === "txt"
      ? "os registros TXT dele nunca apareceram"
      : "a verificação dele falhou";
  const by = plan.domain.checkUntil ? ` até ${shortDate(plan.domain.checkUntil)}` : "";
  return plan.domain.validation === "txt"
    ? `precisa de 2 registros TXT${by}`
    : "seguem quando entrar no ar";
}

const shortDate = (ms: number) =>
  new Date(ms).toLocaleDateString("pt-BR", { month: "short", day: "numeric" });

function HostAction({
  orgId,
  host,
  plan,
  onSkip,
}: {
  orgId: string;
  host: string;
  plan: HostPlan;
  onSkip: (skip: boolean) => void;
}) {
  const leaveOut = (
    <Button variant="ghost" size="sm" onClick={() => onSkip(true)}>
      Deixar de fora
    </Button>
  );
  switch (plan.kind) {
    case "skipped":
      return (
        <Button variant="ghost" size="sm" onClick={() => onSkip(false)}>
          Trazer de volta
        </Button>
      );
    case "missing":
      return <AddHost orgId={orgId} host={host} />;
    case "locked":
      return null;
    case "service":
      return plan.onto ? leaveOut : null;
    case "unknown":
      return leaveOut;
    case "domain":
      return (
        <div className="flex items-center gap-2">
          {leaveOut}
          <HostStatus orgId={orgId} domain={plan.domain} />
        </div>
      );
  }
}

function HostStatus({ orgId, domain }: { orgId: string; domain: DomainDTO }) {
  const toast = useToast();
  const { retry } = useDomainMutations(orgId);
  if (domain.status === "error")
    return (
      <div className="flex items-center gap-2">
        <span
          title={domain.statusReason || undefined}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-danger"
        >
          <span aria-hidden className="size-2 shrink-0 rounded-full bg-danger" />
          Falhou
          {domain.statusReason && <span className="sr-only">: {domain.statusReason}</span>}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            retry.mutate(domain.id, {
              onError: (e) => toast(e instanceof ApiError ? e.message : "Algo deu errado", "error"),
            })
          }
        >
          <BusyContent busy={retry.isPending}>Tentar de novo</BusyContent>
        </Button>
      </div>
    );
  return <ImportDomainStatus domain={domain} label={domainState(domain)} />;
}

function ImportDomainStatus({ domain, label }: { domain: DomainDTO; label: string }) {
  return <LiveStatus done={domain.status === "active"} label={label} className="shrink-0" />;
}

function domainState(domain: DomainDTO) {
  if (domain.status === "active") return "No ar";
  return domain.validation === "txt" ? "Conferindo registros TXT" : "Conferindo DNS";
}

function AddHost({ orgId, host }: { orgId: string; host: string }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);

  const add = async () => {
    setAdding(true);
    try {
      await api<DomainDTO>(`/orgs/${orgId}/domains`, {
        method: "POST",
        body: { hostname: host, validation: "txt" },
      });
      await qc.invalidateQueries({ queryKey: ["domains", orgId] });
    } catch (error) {
      toast(error instanceof ApiError ? error.message : "Algo deu errado", "error");
    } finally {
      setAdding(false);
    }
  };

  return (
    <Button variant="outline" size="sm" aria-label={`Adicionar ${host}`} onClick={() => void add()}>
      <BusyContent busy={adding}>Adicionar domínio</BusyContent>
    </Button>
  );
}

async function sendChunks(
  path: string,
  rows: ImportRow[],
  onProgress: (done: number) => void,
): Promise<{ verdicts: ImportVerdict[]; room: number | null }> {
  const verdicts: ImportVerdict[] = [];
  let room: number | null = null;
  let done = 0;
  await chunkRows(rows, CHECK_CHUNK_ROWS).reduce(
    (previous, chunk) =>
      previous.then(async () => {
        const result = await api<{ verdicts?: ImportVerdict[]; room?: number }>(path, {
          method: "POST",
          body: { rows: chunk },
        });
        verdicts.push(...(result.verdicts ?? []));
        room = result.room ?? room;
        done += chunk.length;
        onProgress(done);
      }),
    Promise.resolve(),
  );
  return { verdicts, room };
}

function Progress({ done, total, label }: { done: number; total: number; label: string }) {
  const share = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-surface p-4 smooth-shadow-ring-xs">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <p className="tnum">
          <span className="font-medium">{label}:</span>{" "}
          <span className="text-muted">
            {done.toLocaleString("pt-BR")} de {total.toLocaleString("pt-BR")}
          </span>
        </p>
        <span className="tnum text-xs text-muted" aria-hidden>
          {share}%
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={share}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 overflow-hidden rounded-full bg-surface-2"
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
          style={{ width: `${share}%` }}
        />
      </div>
    </div>
  );
}

function Totals({ items }: { items: { label: string; value: number }[] }) {
  return (
    <dl
      className="grid overflow-hidden rounded-xl bg-surface smooth-shadow-ring-xs [&>*+*]:shadow-[inset_1px_0_0_var(--border)]"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => (
        <div key={item.label} className="flex flex-col justify-between gap-0.5 px-3 py-3 sm:px-4">
          <dt className="text-xs text-pretty text-muted">{item.label}</dt>
          <dd className="tnum text-xl font-semibold tracking-tight sm:text-2xl">
            {item.value.toLocaleString("pt-BR")}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const shortOf = (row: ImportRow) => `${row.host}/${row.slug}`;

function Problems({
  rows,
  total = rows.length,
}: {
  rows: { line: number; address: string; reason: string }[];
  total?: number;
}) {
  if (!rows.length) return null;
  const shown = rows.slice(0, 50);
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-muted">Não vai importar</h3>
      <ul className={cn(LIST_CARD, "sm:hidden")}>
        {shown.map((row) => (
          <li key={row.line} className="flex flex-col gap-1 px-4 py-2.5 text-sm">
            <span className="tnum text-xs text-muted">Linha {row.line}</span>
            {row.address && <span className="font-mono text-xs break-all">{row.address}</span>}
            <span className="text-pretty">{row.reason}</span>
          </li>
        ))}
      </ul>
      <Table className="max-sm:hidden" minWidth="min-w-[36rem]">
        <thead>
          <tr>
            <Th className="w-16 text-right">Linha</Th>
            <Th>URL curta</Th>
            <Th>Por quê</Th>
          </tr>
        </thead>
        <tbody>
          {shown.map((row) => (
            <tr key={row.line} className="align-top">
              <Td className="tnum text-right text-muted">{row.line}</Td>
              <Td className="font-mono text-xs whitespace-nowrap">{row.address}</Td>
              <Td className="text-pretty">{row.reason}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {total > shown.length && (
        <p className="tnum text-sm text-muted">
          E mais {(total - shown.length).toLocaleString("pt-BR")} como estes.
        </p>
      )}
    </div>
  );
}

function problemsOf(rows: ImportRow[], verdicts: ImportVerdict[], unreadable: UnreadableRow[]) {
  const byLine = new Map(rows.map((row) => [row.line, row]));
  return [
    ...unreadable.map((row) => ({ line: row.line, address: "", reason: row.reason })),
    ...verdicts
      .filter((verdict) => verdict.status === "failed")
      .map((verdict) => {
        const row = byLine.get(verdict.line);
        return {
          line: verdict.line,
          address: row ? shortOf(row) : "",
          reason: verdict.reason ?? "",
        };
      }),
  ].sort((a, b) => a.line - b.line);
}

async function upload(
  orgId: string,
  service: ImportServiceId,
  rows: ImportRow[],
  onProgress: (done: number) => void,
) {
  const base = `/orgs/${orgId}/link-import`;
  const { id } = await api<{ id: string }>(base, {
    method: "POST",
    body: { service, total: rows.length },
  });
  await sendChunks(`${base}/${id}/rows`, rows, onProgress);
  await api(`${base}/${id}/start`, { method: "POST" });
}

function JobView({
  orgId,
  job,
  onNext,
}: {
  orgId: string;
  job: LinkImportDTO;
  onNext?: () => void;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<"retry" | "new" | null>(null);

  useEffect(() => {
    if (job.status !== "done") return;
    void qc.invalidateQueries({ queryKey: ["links", orgId] });
    void qc.invalidateQueries({ queryKey: ["link-import", orgId, "history"] });
  }, [job.status, orgId, qc]);

  const act = (kind: "retry" | "new") => {
    setBusy(kind);
    api(`/orgs/${orgId}/link-import/${job.id}/${kind === "new" ? "dismiss" : "retry"}`, {
      method: "POST",
    })
      .then(() => qc.invalidateQueries({ queryKey: ["link-import", orgId] }))
      .catch((error: Error) =>
        toast(error instanceof ApiError ? error.message : "Algo deu errado", "error"),
      )
      .finally(() => setBusy(null));
  };

  if (job.status === "running")
    return (
      <Section title="Importando seus links">
        <Progress done={job.total - job.pending} total={job.total} label="Importados" />
        <p className="max-w-prose text-sm text-pretty text-muted">
          Isso roda do nosso lado, então você pode fechar a página. Volte a Importar para ver como
          foi.
        </p>
      </Section>
    );

  const imported = job.imported + job.exists;
  return (
    <Section title={job.failed ? "A maioria dos seus links entrou" : "Seus links entraram"}>
      <Totals
        items={[
          { label: "Importados", value: imported },
          { label: "Não importaram", value: job.failed },
        ]}
      />
      <p className="max-w-prose text-sm text-pretty text-muted">
        {onNext
          ? "Eles respondem assim que o domínio deles apontar para o EliLink, que é o próximo passo."
          : "O domínio deles já aponta para o EliLink, então eles respondem agora."}
      </p>
      <Problems
        rows={job.failures.map((row) => ({
          line: row.line,
          address: `${row.host}/${row.slug}`,
          reason: row.reason,
        }))}
        total={job.failed}
      />
      <Nav
        next={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" disabled={!!busy} onClick={() => act("new")}>
              <BusyContent busy={busy === "new"}>Importar outro arquivo</BusyContent>
            </Button>
            {job.failed > 0 && (
              <Button variant="outline" disabled={!!busy} onClick={() => act("retry")}>
                <BusyContent busy={busy === "retry"}>
                  Tentar aqueles {job.failed.toLocaleString("pt-BR")} de novo
                </BusyContent>
              </Button>
            )}
            {onNext ? (
              <Button variant="primary" disabled={!!busy} onClick={onNext}>
                Próximo: trocar o DNS
              </Button>
            ) : (
              <Link to="/links" className={buttonClass({ variant: "primary" })}>
                Ir para seus links
              </Link>
            )}
          </div>
        }
      />
    </Section>
  );
}

function SwitchStep({
  orgId,
  hosts,
  serviceName,
}: {
  orgId: string;
  hosts: string[];
  serviceName: string;
}) {
  const toast = useToast();
  const domains = useDomains(orgId);
  const config = useConfig();
  const appHost = config.data?.appHost ?? window.location.host;
  const byHost = new Map((domains.data ?? []).map((domain) => [domain.hostname, domain]));

  return (
    <Section title="Último passo: aponte seus domínios para o EliLink">
      <p className="max-w-prose text-sm text-pretty text-muted">
        Seus links estão no EliLink. Até você mudar o DNS, as pessoas ainda chegam a eles pelo{" "}
        {serviceName}.
      </p>
      <ul className={LIST_CARD}>
        {hosts.map((host) => {
          const domain = byHost.get(host);
          if (!domain || (domain.status === "active" && domain.validation !== "txt")) return null;
          const ready = domain.status === "active";
          return (
            <li key={host} className="flex flex-col gap-3 px-4 py-3">
              <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-sm break-all">{host}</span>
                {domain.status === "error" ? (
                  <HostStatus orgId={orgId} domain={domain} />
                ) : (
                  <ImportDomainStatus
                    domain={domain}
                    label={ready ? "Pronto para trocar" : "Conferindo registros TXT"}
                  />
                )}
              </div>
              {ready ? (
                <>
                  <p className="max-w-prose text-sm text-pretty">
                    O certificado foi emitido. Mude este CNAME no seu provedor de DNS e seus links
                    respondem pelo EliLink assim que valer, sem interrupção.
                  </p>
                  <RecordLine
                    type="CNAME"
                    name={host}
                    value={appHost}
                    onCopy={(text) => copyToClipboard(text, toast)}
                  />
                </>
              ) : (
                <>
                  <p className="max-w-prose text-sm text-pretty">
                    {domain.status === "error" ? (
                      <>
                        Nunca vimos estes registros TXT, então paramos de conferir. Seus links estão
                        importados e esperam neste domínio. Adicione os registros e tente de novo.
                      </>
                    ) : (
                      <>
                        Ainda não vimos os registros TXT. Quando eles entrarem, o certificado é
                        emitido e isto fica pronto, geralmente em minutos.
                        {domain.checkUntil &&
                          ` Continuamos conferindo até ${shortDate(domain.checkUntil)}.`}
                      </>
                    )}
                  </p>
                  <DnsRecords orgId={orgId} domain={domain} showCname={false} />
                </>
              )}
            </li>
          );
        })}
      </ul>
      <Nav
        next={
          <Link to="/links" className={buttonClass({ variant: "primary" })}>
            Ir para seus links
          </Link>
        }
      />
    </Section>
  );
}
