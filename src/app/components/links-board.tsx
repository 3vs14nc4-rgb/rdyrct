import { IconArrowDown, IconArrowUp, IconMinus } from "@tabler/icons-react";
import type { LinkListItem } from "@/shared/types";
import { cn } from "../ui/cn";
import { CategoryBadge, useCategories } from "./categories";
import { useCurrentOrg } from "../lib/current-org";

/** Variação da sparkline: segunda metade contra a primeira, com seta e período. */
export function SparkDelta({ spark }: { spark: number[] }) {
  if (spark.length < 2) return null;
  const half = Math.floor(spark.length / 2);
  const before = spark.slice(0, half).reduce((a, b) => a + b, 0);
  const after = spark.slice(half).reduce((a, b) => a + b, 0);
  if (before === 0 && after === 0)
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-butter">
        <IconMinus size={13} aria-hidden /> 0% · período
      </span>
    );
  const pct = before === 0 ? 100 : Math.round(((after - before) / before) * 100);
  const up = pct > 0;
  const flat = pct === 0;
  const Arrow = flat ? IconMinus : up ? IconArrowUp : IconArrowDown;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-semibold tnum",
        flat ? "text-butter" : up ? "text-mint" : "text-danger",
      )}
      title="Cliques da segunda metade do período contra a primeira"
    >
      <Arrow size={13} aria-hidden />
      {up ? "+" : ""}
      {pct}% · período
    </span>
  );
}

type Column = { id: string; title: string; dot: string; rows: LinkListItem[] };

/** Kanban leve dos links desta página: ativo, sem cliques e suspenso, com contagem. */
export function LinksBoard({
  rows,
  navigate,
}: {
  rows: LinkListItem[];
  navigate: (to: string) => void;
}) {
  const { org } = useCurrentOrg();
  const categories = useCategories(org?.id, "links");
  const columns: Column[] = [
    {
      id: "ativos",
      title: "Ativos",
      dot: "bg-mint",
      rows: rows.filter((r) => !r.suspendedAt && r.clicks > 0),
    },
    {
      id: "sem-cliques",
      title: "Sem cliques",
      dot: "bg-butter",
      rows: rows.filter((r) => !r.suspendedAt && r.clicks === 0),
    },
    {
      id: "suspensos",
      title: "Suspensos",
      dot: "bg-danger",
      rows: rows.filter((r) => r.suspendedAt),
    },
  ];
  return (
    <div className="grid gap-3 md:grid-cols-3" aria-label="Quadro de links desta página">
      {columns.map((col) => (
        <section key={col.id} className="rounded-xl bg-surface-2/60 p-3">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold whitespace-nowrap">
            <span aria-hidden className={cn("size-2 rounded-full", col.dot)} />
            {col.title}
            <span className="tnum text-xs font-medium text-muted">{col.rows.length}</span>
          </h2>
          <div className="flex max-h-[32rem] flex-col gap-2 overflow-y-auto pr-1">
            {col.rows.length === 0 && (
              <p className="rounded-lg bg-surface px-3 py-4 text-center text-xs text-muted">
                Nenhum nesta página.
              </p>
            )}
            {col.rows.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() =>
                  navigate(
                    row.domain
                      ? `/links/${row.slug}?domain=${encodeURIComponent(row.domain)}`
                      : `/links/${row.slug}`,
                  )
                }
                className="rounded-lg bg-surface p-3 text-left smooth-shadow-ring-xs transition-transform duration-150 hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span className="block truncate font-mono text-sm font-semibold text-accent">
                  /{row.slug}
                </span>
                {row.title && (
                  <span className="mt-0.5 block truncate text-xs text-muted">{row.title}</span>
                )}
                {(() => {
                  const c = (categories.data ?? []).find((x) => x.id === row.categoryId);
                  return c ? (
                    <span className="mt-2 block">
                      <CategoryBadge category={c} />
                    </span>
                  ) : null;
                })()}
                <span className="mt-2 flex items-center justify-between gap-2">
                  <span className="tnum text-xs text-muted">
                    {row.clicks.toLocaleString("pt-BR")} cliques
                  </span>
                  <SparkDelta spark={row.spark} />
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Multilinks: vários endereços curtos agrupados pelo mesmo destino. */
export function LinksByDestination({
  rows,
  navigate,
}: {
  rows: LinkListItem[];
  navigate: (to: string) => void;
}) {
  const { org } = useCurrentOrg();
  const categories = useCategories(org?.id, "links");
  const groups = new Map<string, LinkListItem[]>();
  for (const row of rows)
    groups.set(row.destination, [...(groups.get(row.destination) ?? []), row]);
  const sorted = [...groups.entries()].sort(
    (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]),
  );
  if (!sorted.length)
    return (
      <p className="rounded-xl bg-surface px-4 py-6 text-center text-sm text-muted">
        Nenhum link nesta página.
      </p>
    );
  return (
    <div className="flex flex-col gap-3" aria-label="Links agrupados por destino">
      {sorted.map(([destination, group]) => (
        <section key={destination} className="rounded-xl bg-surface p-4 smooth-shadow-ring-xs">
          <h2 className="flex min-w-0 items-center gap-2 text-sm font-semibold whitespace-nowrap">
            <span className="truncate font-mono text-accent">{destination}</span>
            <span className="tnum shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">
              {group.length} {group.length === 1 ? "link" : "links"}
            </span>
            <span className="tnum shrink-0 text-xs font-medium text-muted">
              {group.reduce((n, r) => n + r.clicks, 0).toLocaleString("pt-BR")} cliques
            </span>
          </h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {group.map((row) => {
              const category = (categories.data ?? []).find((c) => c.id === row.categoryId);
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() =>
                    navigate(
                      row.domain
                        ? `/links/${row.slug}?domain=${encodeURIComponent(row.domain)}`
                        : `/links/${row.slug}`,
                    )
                  }
                  className="rounded-lg bg-surface-2/60 p-3 text-left transition-transform duration-150 hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <span className="block truncate font-mono text-sm font-semibold text-accent">
                    {row.domain ? `${row.domain}/` : ""}
                    {row.slug}
                  </span>
                  {row.title && (
                    <span className="mt-0.5 block truncate text-xs text-muted">{row.title}</span>
                  )}
                  <span className="mt-2 flex flex-wrap items-center gap-2">
                    {category && <CategoryBadge category={category} />}
                    <span className="tnum text-xs text-muted">
                      {row.clicks.toLocaleString("pt-BR")} cliques
                    </span>
                    <SparkDelta spark={row.spark} />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
