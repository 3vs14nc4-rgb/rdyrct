import { useEffect, useState } from "react";
import { formatInt } from "@/shared/format";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { Button } from "./button";
import { cn } from "./cn";

const n = formatInt;

/** Paginação de lista no cliente: página, fatia e total, presa ao intervalo válido. */
export function usePaged<T>(items: readonly T[], pageSize = 10) {
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  useEffect(() => {
    if (page > totalPages - 1) setPage(totalPages - 1);
  }, [page, totalPages]);
  const safe = Math.min(page, totalPages - 1);
  return {
    page: safe,
    setPage,
    totalPages,
    total: items.length,
    pageSize,
    slice: items.slice(safe * pageSize, safe * pageSize + pageSize),
  };
}

/** Rodapé de paginação com total visível: "1 a 10 de 57" + Anterior/Próxima. */
export function ListPager({
  page,
  pageSize,
  rows,
  total,
  onPage,
  className,
}: {
  page: number;
  pageSize: number;
  rows: number;
  total: number;
  onPage: (page: number) => void;
  className?: string;
}) {
  if (total === 0) return null;
  const from = page * pageSize + 1;
  const to = page * pageSize + rows;
  const hasNext = to < total;
  return (
    <div className={cn("flex min-h-12 items-center justify-between gap-3 px-4 py-2", className)}>
      <span className="tnum text-xs text-muted">
        {n(from)} a {n(to)} de {n(total)}
      </span>
      {(page > 0 || hasNext) && (
        <span className="flex gap-1.5">
          <Button size="sm" onClick={() => onPage(page - 1)} disabled={page === 0}>
            <IconChevronLeft size={14} aria-hidden /> Anterior
          </Button>
          <Button size="sm" onClick={() => onPage(page + 1)} disabled={!hasNext}>
            Próxima <IconChevronRight size={14} aria-hidden />
          </Button>
        </span>
      )}
    </div>
  );
}

// The total is optional: a cursor-paged endpoint does not count the table, and that count is
// the expensive query the paging moved away from.
export function CursorPager({
  page,
  pageSize,
  rows,
  total,
  hasNext,
  onBack,
  onNext,
  className,
}: {
  page: number;
  pageSize: number;
  rows: number;
  total?: number;
  hasNext: boolean;
  onBack: () => void;
  onNext: () => void;
  className?: string;
}) {
  if (rows === 0) return null;
  const from = page * pageSize + 1;
  const to = page * pageSize + rows;
  const single = page === 0 && !hasNext;
  return (
    <div className={cn("flex min-h-12 items-center justify-between gap-3 px-4 py-2", className)}>
      <span className="tnum text-xs text-muted">
        {n(from)} a {n(to)}
        {total !== undefined && total >= to ? ` de ${n(total)}` : ""}
      </span>
      {!single && (
        <span className="flex gap-1.5">
          <Button size="sm" onClick={onBack} disabled={page === 0}>
            <IconChevronLeft size={14} aria-hidden /> Anterior
          </Button>
          <Button size="sm" onClick={onNext} disabled={!hasNext}>
            Próxima <IconChevronRight size={14} aria-hidden />
          </Button>
        </span>
      )}
    </div>
  );
}

export function Pager({
  page,
  totalPages,
  total,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total?: number;
  onPageChange: (fn: (p: number) => number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-center gap-2">
      <button
        type="button"
        onClick={() => onPageChange((p) => Math.max(0, p - 1))}
        disabled={page === 0}
        className="cursor-pointer rounded-md px-2.5 py-1 text-xs text-muted transition-[color,scale] duration-200 ease-out enabled:active:scale-[0.96] [@media(hover:hover)]:hover:text-text disabled:opacity-40"
      >
        <IconChevronLeft size={14} aria-hidden /> Anterior
      </button>
      <span className="text-xs text-muted tnum">
        Página {n(page + 1)} de {n(totalPages)}
        {total !== undefined ? ` · ${n(total)} itens` : ""}
      </span>
      <button
        type="button"
        onClick={() => onPageChange((p) => Math.min(totalPages - 1, p + 1))}
        disabled={page >= totalPages - 1}
        className="cursor-pointer rounded-md px-2.5 py-1 text-xs text-muted transition-[color,scale] duration-200 ease-out enabled:active:scale-[0.96] [@media(hover:hover)]:hover:text-text disabled:opacity-40"
      >
        Próxima <IconChevronRight size={14} aria-hidden />
      </button>
    </div>
  );
}
