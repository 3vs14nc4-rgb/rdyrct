/** Cross-org link moderation (#67). Anonymous links (#96) are listed here too:
 * a report naming a slug does not say which table it came from. */
import { settle } from "../../lib/route-preload";
import { useRef, useState } from "react";
import { useScrollFade } from "../../ui/scroll-fade";
import { useHeld } from "@/app/lib/use-held";
import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  Ban,
  ExternalLink,
  ShieldQuestionMark,
  Trash2,
  TriangleAlert,
  Undo2,
  X,
} from "@/app/ui/icons";
import {
  adminAnonLinksQuery,
  adminBlockedHostsQuery,
  adminReportsQuery,
  useAdminAnonLinks,
  useAdminBlockedHosts,
  useAdminReports,
} from "../../lib/hooks";
import {
  adminLinkCountsQuery,
  adminLinksQuery,
  useAdminLinkCounts,
  useAdminLinksData,
  type AdminLinkFilter,
} from "../../lib/admin-data";
import { api } from "../../lib/api";
import { linkDisplayTitle } from "../../lib/link-display";
import { ShortAddress } from "../../components/short-address";
import type { AdminAnonLinkRow, AdminLinkRow, AdminReportRow, Sort } from "@/shared/types";
import { Table, Td, Th } from "../../ui/misc";
import { Button } from "../../ui/button";
import { Field, Input } from "../../ui/field";
import { Dialog } from "../../ui/dialog";
import { ConfirmDialog } from "../../ui/confirm-dialog";
import { Menu, MenuItem, MenuNote, MenuSeparator } from "../../ui/menu";
import { TableSkeleton } from "../../ui/skeleton";
import { useToast } from "../../ui/toast";
import { withErrorToast } from "../../lib/mutation-toast";
import { shortDate } from "../../lib/dates";
import { SearchInput } from "./search-input";
import { paginate } from "./util";
import { Pager } from "../../ui/pagination";
import { useDebounced } from "../../lib/use-debounced";
import { SortTh } from "../../ui/sort-th";
import { sortRows } from "../../lib/sort";
import { useSearchParams, HrefLink } from "../../lib/router-search";
import { BlockedHosts } from "./blocked-hosts";
import { linkStateDetail, linkStateRank } from "./link-state";
import { LinkStateBadge } from "./link-state-badge";
import { FilterPill, PHONE, RowMenuTrigger, SectionHeading, fullNumber } from "./admin-kit";
import { BusyContent, Spinner } from "../../ui/spinner";
import { OverflowTip } from "@/app/ui/overflow-tip";
import { Tooltip } from "@/app/ui/tooltip";

function SlugAndDestinationHeaders({ sort, onSort }: { sort: Sort; onSort: (s: Sort) => void }) {
  return (
    <>
      <SortTh label="Link" sortKey="slug" sort={sort} onSort={onSort} className={COL.link} />
      <SortTh label="Destino" sortKey="destination" sort={sort} onSort={onSort} />
    </>
  );
}

const COL = {
  check: "w-11 pr-0",
  link: "w-[24%]",
  org: "w-[17%]",
  state: "w-40",
  reports: "w-[5.25rem] pl-2 text-right",
  clicks: "w-[4.5rem] pl-2 text-right",
  date: "w-28",
  actions: "w-12 px-2",
} as const;

function pendingId(mutation: { isPending: boolean; variables?: string }): string | null {
  return mutation.isPending ? (mutation.variables ?? null) : null;
}

function pendingLinkId(mutation: { isPending: boolean; variables?: AdminLinkRow }) {
  return pendingId({ isPending: mutation.isPending, variables: mutation.variables?.id });
}

type RowActions = {
  selected: boolean;
  onSelect: (l: AdminLinkRow) => void;
  onSuspend: (l: AdminLinkRow) => void;
  onRestore: (l: AdminLinkRow) => void;
  onDelete: (l: AdminLinkRow) => void;
  onRescore: (l: AdminLinkRow) => void;
  rescoring: boolean;
  onWarn: (l: AdminLinkRow) => void;
  warning: boolean;
};

function RowMenu({
  slug,
  destination,
  note,
  children,
}: {
  slug: string;
  destination: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <Menu align="end" label={`Ações para ${slug}`} trigger={<RowMenuTrigger />}>
      <MenuNote>
        {note.split(" · ").map((fact) => (
          <span key={fact} className="block">
            {fact}
          </span>
        ))}
      </MenuNote>
      <MenuSeparator />
      <MenuItem onClick={() => window.open(destination, "_blank", "noopener,noreferrer")}>
        <ExternalLink size={14} /> Abrir destino
      </MenuItem>
      {children}
    </Menu>
  );
}

/** paginate() would otherwise clamp to the last page of a smaller result set. */
function useTableSearch() {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const search = (value: string) => {
    setQuery(value);
    setPage(0);
  };
  return { query, search, page, setPage };
}

function DeleteLinkDialog({
  link,
  pending,
  onClose,
  onConfirm,
  children,
}: {
  link: { id: string; slug: string } | null;
  pending: boolean;
  onClose: () => void;
  onConfirm: (id: string) => void;
  children: React.ReactNode;
}) {
  return (
    <ConfirmDialog
      title="Excluir este link?"
      open={!!link}
      onClose={onClose}
      onConfirm={() => link && onConfirm(link.id)}
      confirmLabel="Excluir link"
      danger
      pending={pending}
    >
      <p className="text-sm text-muted">
        <span className="font-mono font-bold text-text">/{link?.slug}</span> {children}
      </p>
    </ConfirmDialog>
  );
}

function SuspendDialog({ link, onClose }: { link: AdminLinkRow | null; onClose: () => void }) {
  const named = useHeld(link);
  return (
    <Dialog
      open={!!link}
      onOpenChange={(open) => !open && onClose()}
      title={named ? `Suspender ${linkDisplayTitle(named.url)}?` : "Suspender este link?"}
    >
      {link && <SuspendForm key={link.id} link={link} onClose={onClose} />}
    </Dialog>
  );
}

function SuspendForm({ link, onClose }: { link: AdminLinkRow; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const reasonRef = useRef<HTMLInputElement>(null);

  const suspend = useMutation({
    mutationFn: (input: { id: string; reason: string }) =>
      api(`/admin/links/${input.id}`, {
        method: "PATCH",
        body: { suspended: true, reason: input.reason },
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin", "links"] });
      await qc.invalidateQueries({ queryKey: ["admin", "audit"] });
      toast("Link suspenso. Ele para de redirecionar em todo lugar em um minuto.");
      onClose();
    },
    onError: withErrorToast(toast),
  });

  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const trimmed = reason.trim();
        if (!trimmed) {
          setMissing(true);
          reasonRef.current?.focus();
          return;
        }
        suspend.mutate({ id: link.id, reason: trimmed });
      }}
    >
      <p className="text-sm text-pretty text-muted">
        O redirecionamento para em um minuto em todo lugar e continua parado depois que o dono edita
        o link. Nada é excluído: o link e os cliques dele sobrevivem, e você pode restaurá-lo.
      </p>
      <Field
        label="Motivo"
        hint="Vai para o registro de auditoria."
        error={missing ? "Obrigatório" : undefined}
      >
        <Input
          ref={reasonRef}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            if (event.target.value.trim()) setMissing(false);
          }}
          placeholder="Denúncia de phishing, chamado 412"
          autoFocus
        />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" disabled={suspend.isPending}>
          <BusyContent busy={suspend.isPending}>Suspender link</BusyContent>
        </Button>
      </div>
    </form>
  );
}

function WarnMenuItem({
  link,
  warning,
  onWarn,
}: {
  link: AdminLinkRow;
  warning: boolean;
  onWarn: (l: AdminLinkRow) => void;
}) {
  if (link.suspendedAt) return null;
  return (
    <MenuItem disabled={warning} onClick={() => onWarn(link)}>
      {warning ? <Spinner /> : <TriangleAlert size={14} />}{" "}
      {link.warnedAt ? "Remover aviso" : "Mostrar um aviso"}
    </MenuItem>
  );
}

function ReportsCell({ count }: { count: number }) {
  if (count === 0)
    return (
      <Td className={`pl-2 text-right text-muted ${PHONE.hide}`}>
        <span aria-label="Sem denúncias">–</span>
      </Td>
    );
  return (
    <Td className={`pl-2 text-right tnum ${PHONE.meta}`} data-label="Denúncias">
      {fullNumber(count)}
    </Td>
  );
}

function LinkRow({
  link,
  selectable,
  ...actions
}: { link: AdminLinkRow; selectable: boolean } & RowActions) {
  return (
    <tr className={PHONE.row}>
      {selectable && (
        <Td className="pr-0 max-sm:order-0 max-sm:border-0 max-sm:p-0">
          <input
            type="checkbox"
            aria-label={`Selecionar ${link.slug}`}
            checked={actions.selected}
            onChange={() => actions.onSelect(link)}
            className="size-4 cursor-pointer accent-accent"
          />
        </Td>
      )}
      <Td className={`${PHONE.main} ${selectable ? "max-sm:w-[calc(100%-5.5rem)]" : ""}`}>
        <ShortAddress
          url={link.url}
          slug={link.slug}
          className="text-sm"
          slugClassName="font-semibold"
        />
      </Td>
      <OverflowTip content={link.destination}>
        <Td className="truncate font-mono text-xs text-muted max-sm:order-2 max-sm:w-full max-sm:border-0 max-sm:p-0">
          {link.destination.replace(/^https:\/\//, "")}
        </Td>
      </OverflowTip>
      <Td className={`truncate ${PHONE.meta} max-sm:max-w-full max-sm:before:content-none`}>
        <OverflowTip content={link.orgName}>
          <HrefLink
            href={`/admin/links?org=${encodeURIComponent(link.orgId)}`}
            className="block truncate [@media(hover:hover)]:hover:text-accent [@media(hover:hover)]:hover:underline"
          >
            {link.orgName}
          </HrefLink>
        </OverflowTip>
      </Td>
      <ReportsCell count={link.reportCount} />
      <Td className={`pl-2 text-right tnum ${PHONE.meta}`} data-label="Cliques">
        {fullNumber(link.clicks)}
      </Td>
      <Td className="max-sm:order-3 max-sm:w-full max-sm:border-0 max-sm:p-0">
        <LinkStateBadge link={link} />
      </Td>
      <Td className={`px-2 ${PHONE.menu}`}>
        <LinkActions link={link} {...actions} />
      </Td>
    </tr>
  );
}

function LinkActions({
  link,
  onSuspend,
  onRestore,
  onDelete,
  onRescore,
  rescoring,
  onWarn,
  warning,
}: { link: AdminLinkRow } & Omit<RowActions, "selected" | "onSelect">) {
  return (
    <RowMenu slug={link.slug} destination={link.destination} note={linkStateDetail(link)}>
      <MenuItem disabled={rescoring} onClick={() => onRescore(link)}>
        {rescoring ? <Spinner /> : <ShieldQuestionMark size={14} />} Conferir o destino de novo
      </MenuItem>
      <WarnMenuItem link={link} warning={warning} onWarn={onWarn} />
      <MenuSeparator />
      {link.suspendedAt ? (
        <MenuItem onClick={() => onRestore(link)}>
          <Undo2 size={14} /> Restaurar link
        </MenuItem>
      ) : (
        <MenuItem className="text-danger" onClick={() => onSuspend(link)}>
          <Ban size={14} /> Suspender link
        </MenuItem>
      )}
      <MenuItem className="text-danger" onClick={() => onDelete(link)}>
        <Trash2 size={14} /> Excluir link
      </MenuItem>
    </RowMenu>
  );
}

function LinksTable({
  rows,
  isPending,
  sort,
  onSort,
  onSuspend,
  onRestore,
  onDelete,
  onRescore,
  rescoringId,
  onWarn,
  warningId,
  selectable,
  selectedIds,
  onSelect,
  onSelectAll,
}: {
  selectable: boolean;
  selectedIds: Set<string>;
  onSelect: (l: AdminLinkRow) => void;
  onSelectAll: (checked: boolean) => void;
  rows: AdminLinkRow[];
  isPending: boolean;
  sort: Sort;
  onSort: (s: Sort) => void;
  onSuspend: (l: AdminLinkRow) => void;
  onRestore: (l: AdminLinkRow) => void;
  onDelete: (l: AdminLinkRow) => void;
  onRescore: (l: AdminLinkRow) => void;
  rescoringId: string | null;
  onWarn: (l: AdminLinkRow) => void;
  warningId: string | null;
}) {
  if (isPending) return <TableSkeleton rows={6} testId="admin-links-rows-skeleton" />;
  if (rows.length === 0)
    return <p className="py-6 text-center text-sm text-muted">Nenhum link corresponde a isso.</p>;

  return (
    // Fixed layout: in an auto-layout table a long destination sets the column width and pushes past the card, and `max-w` on the cell is ignored.
    <Table fixed minWidth={`sm:min-w-[48rem] ${PHONE.table}`}>
      <thead className={PHONE.head}>
        <tr>
          {selectable && (
            <Th className={COL.check}>
              <input
                type="checkbox"
                aria-label="Selecionar todos os links desta página"
                checked={rows.length > 0 && rows.every((l) => selectedIds.has(l.id))}
                onChange={(e) => onSelectAll(e.target.checked)}
                className="size-4 cursor-pointer accent-accent"
              />
            </Th>
          )}
          <SlugAndDestinationHeaders sort={sort} onSort={onSort} />
          <SortTh
            label="Organização"
            sortKey="orgName"
            sort={sort}
            onSort={onSort}
            className={COL.org}
          />
          <SortTh
            label="Denúncias"
            sortKey="reportCount"
            sort={sort}
            onSort={onSort}
            className={COL.reports}
          />
          <SortTh
            label="Cliques"
            sortKey="clicks"
            sort={sort}
            onSort={onSort}
            className={COL.clicks}
          />
          <SortTh
            label="Estado"
            sortKey="state"
            sort={sort}
            onSort={onSort}
            className={COL.state}
          />
          <Th className={COL.actions}>
            <span className="sr-only">Ações</span>
          </Th>
        </tr>
      </thead>
      <tbody className={PHONE.body}>
        {rows.map((link) => (
          <LinkRow
            key={link.id}
            link={link}
            selectable={selectable}
            onSuspend={onSuspend}
            onRestore={onRestore}
            onDelete={onDelete}
            onRescore={onRescore}
            rescoring={rescoringId === link.id}
            onWarn={onWarn}
            warning={warningId === link.id}
            selected={selectedIds.has(link.id)}
            onSelect={onSelect}
          />
        ))}
      </tbody>
    </Table>
  );
}

function AnonymousLinksTable({
  rows,
  isPending,
  sort,
  onSort,
  onDelete,
}: {
  rows: AdminAnonLinkRow[];
  isPending: boolean;
  sort: Sort;
  onSort: (s: Sort) => void;
  onDelete: (l: AdminAnonLinkRow) => void;
}) {
  if (isPending) return <TableSkeleton rows={6} testId="admin-links-rows-skeleton" />;
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted">Nada aqui.</p>;
  return (
    <Table fixed minWidth={`sm:min-w-[52rem] ${PHONE.table}`}>
      <thead className={PHONE.head}>
        <tr>
          <SlugAndDestinationHeaders sort={sort} onSort={onSort} />
          <Th className="w-28">Organização</Th>
          <SortTh
            label="Estado"
            sortKey="state"
            sort={sort}
            onSort={onSort}
            className={COL.state}
          />
          <Th className={COL.clicks}>Cliques</Th>
          <SortTh
            label="Criado em"
            sortKey="createdAt"
            sort={sort}
            onSort={onSort}
            className={COL.date}
          />
          <SortTh
            label="Expira em"
            sortKey="expiresAt"
            sort={sort}
            onSort={onSort}
            className={COL.date}
          />
          <Th className={COL.actions}>
            <span className="sr-only">Ações</span>
          </Th>
        </tr>
      </thead>
      <tbody className={PHONE.body}>
        {rows.map((link) => (
          <tr key={link.id} className={PHONE.row}>
            <OverflowTip content={`/${link.slug}`}>
              <Td className={`truncate font-mono text-sm font-semibold ${PHONE.main}`}>
                /{link.slug}
              </Td>
            </OverflowTip>
            <OverflowTip content={link.destination}>
              <Td className="truncate font-mono text-xs text-muted max-sm:order-2 max-sm:w-full max-sm:border-0 max-sm:p-0">
                {link.destination}
              </Td>
            </OverflowTip>
            <Td className={`text-muted ${PHONE.hide}`}>nenhuma</Td>
            <Td className="pr-2 max-sm:order-3 max-sm:border-0 max-sm:p-0">
              <LinkStateBadge link={link} />
            </Td>
            <Tooltip content="Links anônimos não registram cliques">
              <Td className={`pl-2 text-right text-muted ${PHONE.hide}`}>nenhum</Td>
            </Tooltip>
            <Td
              className={`tnum text-xs whitespace-nowrap text-muted ${PHONE.meta}`}
              data-label="Criado em"
            >
              {shortDate(link.createdAt)}
            </Td>
            <Td
              className={`tnum text-xs whitespace-nowrap text-muted ${PHONE.meta}`}
              data-label="Expira em"
            >
              {shortDate(link.expiresAt)}
            </Td>
            <Td className={`px-2 ${PHONE.menu}`}>
              <RowMenu slug={link.slug} destination={link.destination} note={linkStateDetail(link)}>
                <MenuSeparator />
                <MenuItem className="text-danger" onClick={() => onDelete(link)}>
                  <Trash2 size={14} /> Excluir link
                </MenuItem>
              </RowMenu>
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function AnonymousLinks() {
  const { data, isPending } = useAdminAnonLinks();
  const { query, search, page, setPage } = useTableSearch();
  const [sort, setSort] = useState<Sort>({ key: "createdAt", dir: -1 });
  const [deleting, setDeleting] = useState<AdminAnonLinkRow | null>(null);
  const toast = useToast();
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: (id: string) => api(`/admin/links/anonymous/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin", "anon-links"] });
      toast("Link anônimo excluído.");
      setDeleting(null);
    },
    onError: withErrorToast(toast),
  });

  const term = query.trim().toLowerCase();
  const all = sortRows(
    (data ?? []).filter(
      (link) =>
        !term ||
        link.slug.toLowerCase().includes(term) ||
        link.destination.toLowerCase().includes(term),
    ),
    sort,
    {
      slug: (l) => l.slug,
      destination: (l) => l.destination,
      state: linkStateRank,
      expiresAt: (l) => l.expiresAt,
      createdAt: (l) => l.createdAt,
    },
  );
  const { rows, totalPages, safePage } = paginate(all, page);

  return (
    <div className="flex flex-col gap-3">
      <SearchInput
        value={query}
        onChange={search}
        placeholder="Buscar slug ou destino"
        label="Buscar links anônimos"
      />
      <AnonymousLinksTable
        rows={rows}
        isPending={isPending}
        sort={sort}
        onSort={setSort}
        onDelete={setDeleting}
      />
      <Pager page={safePage} totalPages={totalPages} onPageChange={setPage} />

      <DeleteLinkDialog
        link={deleting}
        pending={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={remove.mutate}
      >
        para de redirecionar em um minuto. Ele expiraria sozinho em 24 horas.
      </DeleteLinkDialog>
    </div>
  );
}

function ReportOrg({ report: r }: { report: AdminReportRow }) {
  if (!r.orgId && r.anonymous)
    return (
      <Tooltip content="Criado na página inicial sem conta. Listado em Anônimos">
        <span className="text-muted">anônimo</span>
      </Tooltip>
    );
  if (!r.orgId)
    return (
      <Tooltip content="O endereço não correspondeu a nenhum link">
        <span className="text-muted">sem correspondência</span>
      </Tooltip>
    );
  return (
    <OverflowTip content={r.orgName}>
      <HrefLink
        href={`/admin/links?org=${encodeURIComponent(r.orgId)}`}
        className="block truncate [@media(hover:hover)]:hover:text-accent [@media(hover:hover)]:hover:underline"
      >
        {r.orgName}
      </HrefLink>
    </OverflowTip>
  );
}

function ReportRow({
  report: r,
  pending,
  onDismiss,
}: {
  report: AdminReportRow;
  pending: boolean;
  onDismiss: (id: string) => void;
}) {
  return (
    <tr className={PHONE.row}>
      <OverflowTip content={`/${r.slug}`}>
        <Td
          className={`truncate font-mono text-sm font-semibold ${PHONE.main} max-sm:w-[calc(100%-6rem)]`}
        >
          /{r.slug}
        </Td>
      </OverflowTip>
      <Td className={`truncate ${PHONE.meta} max-sm:before:content-none`}>
        <ReportOrg report={r} />
      </Td>
      <Td className={`first-letter:uppercase ${PHONE.meta} max-sm:before:content-none`}>
        {r.reason === "other" ? "outro" : r.reason}
      </Td>
      <OverflowTip content={r.note}>
        <Td className="truncate text-muted max-sm:order-3 max-sm:w-full max-sm:border-0 max-sm:p-0 max-sm:whitespace-normal">
          {r.note || "nenhuma"}
        </Td>
      </OverflowTip>
      <OverflowTip content={r.contact}>
        <Td className={`truncate text-muted ${PHONE.meta}`} data-label="De">
          {r.contact || "nenhum"}
        </Td>
      </OverflowTip>
      <Td
        className={`tnum text-xs whitespace-nowrap text-muted ${PHONE.meta} max-sm:before:content-none`}
      >
        {shortDate(r.createdAt)}
      </Td>
      <Td className={`px-2 text-right ${PHONE.menu} max-sm:w-auto`}>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => onDismiss(r.id)}>
          Descartar
        </Button>
      </Td>
    </tr>
  );
}

function Reports() {
  const { data, isPending } = useAdminReports();
  const toast = useToast();
  const qc = useQueryClient();
  const dismiss = useMutation({
    mutationFn: (id: string) => api(`/admin/links/reports/${id}/dismiss`, { method: "POST" }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin", "reports"] });
      await qc.invalidateQueries({ queryKey: ["admin", "links"] });
      toast("Denúncia descartada.");
    },
    onError: withErrorToast(toast),
  });
  if (isPending) return <TableSkeleton rows={4} testId="admin-reports-rows-skeleton" />;
  const rows: AdminReportRow[] = data ?? [];
  if (rows.length === 0)
    return <p className="py-6 text-center text-sm text-muted">Nenhuma denúncia aberta.</p>;
  return (
    <Table fixed minWidth={`sm:min-w-[56rem] ${PHONE.table}`}>
      <thead className={PHONE.head}>
        <tr>
          <Th className="w-[14%]">Link</Th>
          <Th className={COL.org}>Organização</Th>
          <Th className="w-28">Motivo</Th>
          <Th>Observação</Th>
          <Th className="w-[16%]">Contato</Th>
          <Th className={COL.date}>Quando</Th>
          <Th className="w-24 px-2">
            <span className="sr-only">Ações</span>
          </Th>
        </tr>
      </thead>
      <tbody className={PHONE.body}>
        {rows.map((r) => (
          <ReportRow key={r.id} report={r} pending={dismiss.isPending} onDismiss={dismiss.mutate} />
        ))}
      </tbody>
    </Table>
  );
}

function useOwnedLinkActions(onRestored: () => void, onDeleted: () => void) {
  const toast = useToast();
  const qc = useQueryClient();

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["admin", "links"] });
    await qc.invalidateQueries({ queryKey: ["admin", "audit"] });
  };

  const restore = useMutation({
    mutationFn: (id: string) =>
      api(`/admin/links/${id}`, { method: "PATCH", body: { suspended: false } }),
    onSuccess: async () => {
      await refresh();
      toast("Link restaurado.");
      onRestored();
    },
    onError: withErrorToast(toast),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/admin/links/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await refresh();
      toast("Link excluído.");
      onDeleted();
    },
    onError: withErrorToast(toast),
  });

  const restoreMany = useMutation({
    mutationFn: (ids: string[]) =>
      api<{ count: number }>("/admin/links/restore", { method: "POST", body: { ids } }),
    onSuccess: async ({ count }) => {
      await refresh();
      toast(`${count} ${count === 1 ? "link restaurado" : "links restaurados"}.`);
    },
    onError: withErrorToast(toast),
  });

  const rescore = useMutation({
    mutationFn: (id: string) =>
      api<{ scored: boolean; score: number | null }>(`/admin/links/${id}/rescore`, {
        method: "POST",
      }),
    onSuccess: async (result) => {
      await refresh();
      toast(...rescoreResult(result));
    },
    onError: withErrorToast(toast),
  });

  const warn = useMutation({
    mutationFn: (link: AdminLinkRow) =>
      api<{ warned: boolean }>(`/admin/links/${link.id}/warning`, {
        method: "PATCH",
        body: { warned: !link.warnedAt },
      }),
    onSuccess: async ({ warned }) => {
      await refresh();
      toast(
        warned
          ? "Aviso ligado. Os visitantes veem para onde o link vai antes de continuar."
          : "Aviso removido. O link redireciona direto.",
      );
    },
    onError: withErrorToast(toast),
  });

  return { restore, restoreMany, remove, rescore, warn };
}

/** "Unscored" is reported as such, never as clean: the provider was unreachable or unrecognised (#68). */
function rescoreResult(result: { scored: boolean; score: number | null }): [string, "error"?] {
  if (!result.scored)
    return ["Sem resposta do verificador. O link continua sem pontuação.", "error"];
  if (result.score && result.score >= 100) return ["Conferido: o destino está bloqueado."];
  return ["Conferido: nada conhecido contra o destino."];
}

function RestoreLinkDialog({
  link,
  pending,
  onClose,
  onConfirm,
}: {
  link: AdminLinkRow | null;
  pending: boolean;
  onClose: () => void;
  onConfirm: (id: string) => void;
}) {
  return (
    <ConfirmDialog
      title="Restaurar este link?"
      open={!!link}
      onClose={onClose}
      onConfirm={() => link && onConfirm(link.id)}
      confirmLabel="Restaurar link"
      pending={pending}
    >
      <p className="text-sm text-muted">
        <span className="font-mono font-bold text-text">/{link?.slug}</span> volta a redirecionar em
        um minuto.
      </p>
    </ConfirmDialog>
  );
}

function ClearOrgFilterButton({ orgName, onClear }: { orgName?: string; onClear: () => void }) {
  const label = `Limpar filtro: ${orgName ?? "uma organização"}`;
  return (
    <Button variant="outline" onClick={onClear} aria-label={label} className="max-w-60">
      <span className="truncate">{orgName ?? "Organização"}</span>
      <X size={14} className="shrink-0 text-muted" />
    </Button>
  );
}

function sortOwnedLinks(data: AdminLinkRow[] | undefined, sort: Sort) {
  // The query applies the org filter, so its 200-row cap counts that org's links.
  return sortRows(data ?? [], sort, {
    slug: (l) => l.slug,
    destination: (l) => l.destination,
    orgName: (l) => l.orgName,
    state: linkStateRank,
    reportCount: (l) => l.reportCount,
    clicks: (l) => l.clicks,
    createdAt: (l) => l.createdAt,
  });
}

function useSelection() {
  const [ids, setIds] = useState<Set<string>>(new Set());
  return {
    ids,
    has: (id: string) => ids.has(id),
    clear: () => setIds(new Set()),
    toggle: (id: string, on: boolean) =>
      setIds((prev) => {
        const next = new Set(prev);
        if (on) next.add(id);
        else next.delete(id);
        return next;
      }),
  };
}

function RestoreSelectedBar({
  count,
  pending,
  onClear,
  onRestore,
}: {
  count: number;
  pending: boolean;
  onClear: () => void;
  onRestore: () => void;
}) {
  if (count === 0) return null;
  return (
    <div className="ml-auto flex items-center gap-2 text-sm">
      <span className="text-muted">
        <span className="font-bold tnum text-text">{count}</span> suspensos selecionados
      </span>
      <Button variant="ghost" size="sm" onClick={onClear}>
        Limpar
      </Button>
      <Button size="sm" disabled={pending} onClick={onRestore}>
        {pending && <Spinner />} Restaurar selecionados
      </Button>
    </div>
  );
}

const FILTERS = [
  { id: "all", label: "Todos" },
  { id: "reported", label: "Denunciados" },
  { id: "flagged", label: "Sinalizados", title: "Sinalizados pelo Google Web Risk" },
  { id: "suspended", label: "Suspensos" },
  { id: "warned", label: "Com aviso" },
] as const satisfies readonly { id: AdminLinkFilter; label: string; title?: string }[];

const LISTS = [
  { id: "reports", label: "Denúncias abertas" },
  { id: "blocked", label: "Hosts bloqueados" },
  { id: "anonymous", label: "Anônimos" },
] as const;
type List = (typeof LISTS)[number]["id"];
type View = AdminLinkFilter | List;

const isFilter = (view: View): view is AdminLinkFilter => FILTERS.some((f) => f.id === view);

function ViewRow({
  view,
  onView,
  counts,
  lists,
}: {
  view: View;
  onView: (view: View) => void;
  counts: Partial<Record<AdminLinkFilter, number>>;
  lists: Partial<Record<List, number>>;
}) {
  return (
    <div role="group" aria-label="Listas de links" className="flex w-max items-center gap-0.5 px-1">
      {FILTERS.map((f) =>
        f.id === "warned" && !counts.warned && view !== "warned" ? null : (
          <FilterPill
            key={f.id}
            on={view === f.id}
            label={f.label}
            title={"title" in f ? f.title : undefined}
            count={counts[f.id]}
            onClick={() => onView(f.id)}
          />
        ),
      )}
      <span aria-hidden className="mx-1.5 h-4 w-px shrink-0 bg-border" />
      {LISTS.map((l) => (
        <FilterPill
          key={l.id}
          on={view === l.id}
          label={l.label}
          count={lists[l.id]}
          onClick={() => onView(l.id)}
        />
      ))}
    </div>
  );
}

function LinkSearch({
  query,
  onSearch,
  orgFilter,
  orgName,
  onClearOrg,
}: {
  query: string;
  onSearch: (value: string) => void;
  orgFilter: string;
  orgName?: string;
  onClearOrg: () => void;
}) {
  return (
    <div className="flex w-full items-center gap-2 sm:w-auto sm:shrink-0">
      {orgFilter && <ClearOrgFilterButton orgName={orgName} onClear={onClearOrg} />}
      <SearchInput
        value={query}
        onChange={onSearch}
        placeholder="Buscar links"
        label="Buscar links"
        className="min-w-0 flex-1 sm:w-48 sm:flex-none"
      />
    </div>
  );
}

function OwnedLinks({
  filter,
  rowsData,
  isPending,
  onSuspend,
}: {
  filter: AdminLinkFilter;
  rowsData: AdminLinkRow[] | undefined;
  isPending: boolean;
  onSuspend: (l: AdminLinkRow) => void;
}) {
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<Sort>({ key: "createdAt", dir: -1 });
  const [restoring, setRestoring] = useState<AdminLinkRow | null>(null);
  const [deleting, setDeleting] = useState<AdminLinkRow | null>(null);
  const selection = useSelection();
  const { restore, restoreMany, remove, rescore, warn } = useOwnedLinkActions(
    () => setRestoring(null),
    () => setDeleting(null),
  );

  const all = sortOwnedLinks(rowsData, sort);
  const { rows, totalPages, safePage } = paginate(all, page);
  const selectable = filter === "suspended";
  const restorable = all.filter((l) => selection.has(l.id) && l.suspendedAt).map((l) => l.id);

  return (
    <div className="flex flex-col gap-3">
      {selectable && restorable.length > 0 && (
        <div className="flex items-center justify-end">
          <RestoreSelectedBar
            count={restorable.length}
            pending={restoreMany.isPending}
            onClear={selection.clear}
            onRestore={() => restoreMany.mutate(restorable, { onSuccess: selection.clear })}
          />
        </div>
      )}
      <LinksTable
        selectable={selectable}
        selectedIds={selection.ids}
        onSelect={(l) => selection.toggle(l.id, !selection.has(l.id))}
        onSelectAll={(on) => rows.forEach((l) => selection.toggle(l.id, on))}
        rows={rows}
        isPending={isPending}
        sort={sort}
        onSort={setSort}
        onSuspend={onSuspend}
        onRestore={setRestoring}
        onDelete={setDeleting}
        onRescore={(link) => rescore.mutate(link.id)}
        rescoringId={pendingId(rescore)}
        onWarn={(link) => warn.mutate(link)}
        warningId={pendingLinkId(warn)}
      />
      <Pager page={safePage} totalPages={totalPages} onPageChange={setPage} />

      <RestoreLinkDialog
        link={restoring}
        pending={restore.isPending}
        onClose={() => setRestoring(null)}
        onConfirm={restore.mutate}
      />

      <DeleteLinkDialog
        link={deleting}
        pending={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={remove.mutate}
      >
        e os cliques dele são removidos para sempre. Suspender para um link sem perder a evidência e
        pode ser desfeito; isto não pode.
      </DeleteLinkDialog>
    </div>
  );
}

export const preload = (qc: QueryClient, searchStr: string) => {
  const org = new URLSearchParams(searchStr).get("org") ?? "";
  return settle([
    qc.ensureQueryData(adminLinksQuery({ q: "", filter: "all", org })),
    qc.ensureQueryData(adminLinkCountsQuery({ q: "", org })),
    qc.ensureQueryData(adminReportsQuery),
    qc.ensureQueryData(adminAnonLinksQuery),
    qc.ensureQueryData(adminBlockedHostsQuery),
  ]);
};

export function AdminLinksPage() {
  const [view, setView] = useState<View>("all");
  const [suspending, setSuspending] = useState<AdminLinkRow | null>(null);
  const [params, setParams] = useSearchParams();
  const orgFilter = params.get("org") ?? "";
  const [query, setQuery] = useState("");
  const pills = useRef<HTMLDivElement>(null);
  useScrollFade(pills);
  // Waits for a pause in typing, since the term reaches the server.
  const search = useDebounced(query);
  const filter = isFilter(view) ? view : "all";
  const shown = useAdminLinksData({ q: search, filter, org: orgFilter });
  const counts = useAdminLinkCounts({ q: search, org: orgFilter });
  const reports = useAdminReports();
  const anon = useAdminAnonLinks();
  const blocked = useAdminBlockedHosts();

  const lists = {
    reports: reports.data?.length,
    blocked: blocked.data?.length,
    anonymous: anon.data?.length,
  };
  const panel = isFilter(view) ? (
    <OwnedLinks
      key={view}
      filter={view}
      rowsData={shown.data}
      isPending={shown.isPending}
      onSuspend={setSuspending}
    />
  ) : view === "reports" ? (
    <Reports />
  ) : view === "blocked" ? (
    <BlockedHosts />
  ) : (
    <AnonymousLinks />
  );

  return (
    <div>
      <SectionHeading>Links</SectionHeading>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:gap-4">
          <div
            ref={pills}
            className="-mx-1 min-w-0 overflow-x-auto [scrollbar-width:none] sm:flex-1"
          >
            <ViewRow view={view} onView={setView} counts={counts.data ?? {}} lists={lists} />
          </div>
          {isFilter(view) && (
            <LinkSearch
              query={query}
              onSearch={setQuery}
              orgFilter={orgFilter}
              orgName={shown.data?.[0]?.orgName}
              onClearOrg={() => {
                params.delete("org");
                setParams(params, { replace: true });
              }}
            />
          )}
        </div>
        {panel}
      </div>

      <SuspendDialog link={suspending} onClose={() => setSuspending(null)} />
    </div>
  );
}
