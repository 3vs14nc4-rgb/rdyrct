import { useState } from "react";
import { keepPreviousData, queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import { IconAlertTriangle, IconCircleX, IconInfoCircle, IconList } from "@tabler/icons-react";
import { api } from "../../lib/api";
import { relativeDate } from "../../lib/dates";
import { settle } from "../../lib/route-preload";
import { useDebounced } from "../../lib/use-debounced";
import { Button } from "../../ui/button";
import { Helptip, LoadError, Table, Td, Th } from "../../ui/misc";
import { CursorPager } from "../../ui/pagination";
import { Segmented } from "../../ui/segmented";
import { TableSkeleton } from "../../ui/skeleton";
import { OverflowTip } from "@/app/ui/overflow-tip";
import { lookup } from "@/shared/lookup";
import { FilterBar, PHONE, SectionHeading, StateLabel, type StateTone } from "./admin-kit";
import { SearchInput } from "./search-input";

interface AdminLogRow {
  id: string;
  level: string;
  event: string;
  message: string;
  orgId: string | null;
  userId: string | null;
  createdAt: number;
}

const PAGE_SIZE = 25;

const LEVELS = [
  { id: "", label: "Todos", icon: IconList },
  { id: "info", label: "Info", icon: IconInfoCircle },
  { id: "aviso", label: "Aviso", icon: IconAlertTriangle },
  { id: "erro", label: "Erro", icon: IconCircleX },
] as const;
type Level = (typeof LEVELS)[number]["id"];

const LEVEL_TONE = { info: "quiet", aviso: "warn", erro: "bad" } as const satisfies Record<
  string,
  StateTone
>;
const LEVEL_LABEL = { info: "Info", aviso: "Aviso", erro: "Erro" } as const;

const WHEN = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

const logsQuery = (level: Level, q: string, page: number) =>
  queryOptions<AdminLogRow[]>({
    queryKey: ["admin", "logs", level, q, page],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
      if (level) params.set("level", level);
      if (q) params.set("q", q);
      return api(`/admin/logs?${params.toString()}`);
    },
    placeholderData: keepPreviousData,
  });

export const preload = (qc: QueryClient) => settle([qc.ensureQueryData(logsQuery("", "", 0))]);

export function AdminLogsPage() {
  const [level, setLevel] = useState<Level>("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const q = useDebounced(query.trim());
  const { data, isPending, isError, isFetching, refetch } = useQuery(logsQuery(level, q, page));
  const rows = data ?? [];
  const filtered = !!level || !!q;

  return (
    <div>
      <SectionHeading>Logs</SectionHeading>
      <div className="flex flex-col gap-4">
        <FilterBar>
          <div className="flex min-w-0 items-center gap-2 overflow-x-auto">
            <Segmented
              label="Nível do log"
              items={LEVELS}
              value={level}
              onChange={(next) => {
                setLevel(next);
                setPage(0);
              }}
            />
            <Helptip
              text="O que a plataforma registrou por dentro: info é rotina, aviso pede olho, erro quebrou alguma coisa."
              label="Ajuda: Logs"
            />
          </div>
          <SearchInput
            value={query}
            onChange={(value) => {
              setQuery(value);
              setPage(0);
            }}
            placeholder="Buscar evento ou mensagem"
            label="Buscar nos logs"
          />
        </FilterBar>

        {isPending ? (
          <TableSkeleton rows={6} />
        ) : isError ? (
          <LoadError
            title="Não deu para carregar os logs"
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
        ) : rows.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm text-muted">
              {page > 0
                ? "Nada mais por aqui."
                : filtered
                  ? "Nenhum log corresponde a isso."
                  : "Nenhum log registrado ainda."}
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
            <Table fixed minWidth={`sm:min-w-[44rem] ${PHONE.table}`}>
              <thead className={PHONE.head}>
                <tr>
                  <Th className="w-[19%]">Quando</Th>
                  <Th className="w-[12%]">Nível</Th>
                  <Th>Evento</Th>
                  <Th className="w-[22%]">Organização / usuário</Th>
                </tr>
              </thead>
              <tbody className={PHONE.body}>
                {rows.map((row) => (
                  <tr key={row.id} className={PHONE.row}>
                    <Td className={PHONE.main}>
                      <span className="flex flex-col gap-0.5 leading-tight whitespace-nowrap">
                        <span className="text-sm first-letter:uppercase">
                          {relativeDate(row.createdAt)}
                        </span>
                        <span className="tnum text-xs text-muted">
                          {WHEN.format(row.createdAt)}
                        </span>
                      </span>
                    </Td>
                    <Td className={PHONE.meta}>
                      <StateLabel tone={lookup(LEVEL_TONE, row.level) ?? "quiet"}>
                        {lookup(LEVEL_LABEL, row.level) ?? row.level}
                      </StateLabel>
                    </Td>
                    <Td className="min-w-0 max-sm:order-3 max-sm:w-full max-sm:border-0 max-sm:p-0">
                      <span className="flex min-w-0 flex-col gap-0.5 leading-tight">
                        <OverflowTip content={row.event}>
                          <span className="truncate font-mono text-xs">{row.event}</span>
                        </OverflowTip>
                        {row.message && (
                          <OverflowTip content={row.message}>
                            <span className="truncate text-sm text-muted">{row.message}</span>
                          </OverflowTip>
                        )}
                      </span>
                    </Td>
                    <Td className={`min-w-0 ${PHONE.meta}`}>
                      <span className="flex min-w-0 flex-col gap-0.5 font-mono text-xs text-muted">
                        <OverflowTip content={row.orgId ?? undefined}>
                          <span className="truncate">{row.orgId ?? "—"}</span>
                        </OverflowTip>
                        <OverflowTip content={row.userId ?? undefined}>
                          <span className="truncate">{row.userId ?? "—"}</span>
                        </OverflowTip>
                      </span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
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
      </div>
    </div>
  );
}
