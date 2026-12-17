import { useCallback, useDeferredValue, useRef, useState, type ComponentType } from "react";
import { formatNumber, formatPercentPoints } from "@/shared/format";
import { IconArrowDown, IconArrowUp, IconSearch, IconWorld, IconMapPin } from "@tabler/icons-react";
import { HrefLink } from "../lib/router-search";
import { Flag } from "./source-tile";
import type { ReactNode, UIEvent } from "react";
import { chartTooltip, EChart, type ChartColors } from "./echart";
import type { SeriesPoint, DeltaValue, TopEntry } from "@/shared/types";
import { CountryMap } from "./country-map";
import { PanelTabs } from "../ui/tabs";
import { Dialog, usePhone } from "../ui/dialog";
import { Input } from "../ui/field";
import { cn } from "../ui/cn";
import { countryName } from "../lib/places";
import { linkPagePath } from "../lib/link-display";

const defaultTickFormat = (day: string) => day.slice(5);

// Cliques por dia em Apache ECharts: linha suave + área, tooltip PT-BR.
export function AreaChart({
  data,
  height = 180,
  tickFormat = defaultTickFormat,
}: {
  data: SeriesPoint[];
  height?: number;
  tickFormat?: (day: string) => string;
}) {
  const option = useCallback(
    (c: ChartColors) => ({
      animationDuration: 450,
      grid: { left: 6, right: 34, top: 12, bottom: 4, containLabel: false },
      tooltip: {
        ...chartTooltip(c),
        formatter: (params: { axisValue: string; value: number }[]) => {
          const p = params[0];
          if (!p) return "";
          const clicks = formatNumber(p.value);
          return `${tickFormat(p.axisValue)}<br/><strong>${clicks}</strong> ${p.value === 1 ? "clique" : "cliques"}`;
        },
      },
      xAxis: {
        type: "category" as const,
        data: data.map((d) => d.day),
        boundaryGap: false,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: c.muted,
          fontSize: 11,
          formatter: (day: string) => tickFormat(day),
          hideOverlap: true,
        },
      },
      yAxis: {
        type: "value" as const,
        position: "right" as const,
        minInterval: 1,
        splitNumber: 2,
        axisLabel: {
          color: c.muted,
          fontSize: 11,
          formatter: (v: number) => formatNumber(v),
        },
        splitLine: { lineStyle: { color: c.border, type: "dashed" as const } },
      },
      series: [
        {
          name: "Cliques",
          type: "line" as const,
          data: data.map((d) => d.clicks),
          smooth: 0.35,
          symbol: "circle",
          symbolSize: 7,
          showSymbol: false,
          lineStyle: { color: c.chart, width: 2 },
          itemStyle: { color: c.chart, borderColor: c.surface, borderWidth: 2 },
          areaStyle: { color: c.chart, opacity: 0.14 },
          emphasis: { focus: "series" as const },
        },
      ],
    }),
    [data, tickFormat],
  );

  if (!data.length) return null;
  return <EChart option={option} height={height} ariaLabel="Cliques por dia" />;
}

// Rosca de participação (dispositivos, navegadores etc.) em ECharts.
export function DonutChart({
  items,
  height = 180,
  ariaLabel,
}: {
  items: { key: string; clicks: number }[];
  height?: number;
  ariaLabel: string;
}) {
  const option = useCallback(
    (c: ChartColors) => {
      const palette = [c.accent, c.accent2, c.sky, c.butter, c.danger, c.chart];
      const total = items.reduce((sum, i) => sum + i.clicks, 0);
      return {
        animationDuration: 450,
        color: palette,
        tooltip: {
          ...chartTooltip(c),
          trigger: "item" as const,
          formatter: (p: { name: string; value: number; percent: number }) =>
            `${p.name}<br/><strong>${formatNumber(p.value)}</strong> ${p.value === 1 ? "clique" : "cliques"} · ${formatPercentPoints(p.percent, 1)}`,
        },
        legend: {
          bottom: 0,
          icon: "circle",
          itemWidth: 8,
          itemHeight: 8,
          textStyle: { color: c.muted, fontSize: 11 },
        },
        series: [
          {
            name: ariaLabel,
            type: "pie" as const,
            radius: ["52%", "78%"],
            center: ["50%", "44%"],
            avoidLabelOverlap: true,
            label: { show: false },
            itemStyle: { borderColor: c.surface, borderWidth: 2, borderRadius: 4 },
            data: items.map((i) => ({ name: i.key, value: i.clicks })),
          },
        ],
        graphic:
          total > 0
            ? [
                {
                  type: "text" as const,
                  left: "center",
                  top: "38%",
                  style: {
                    text: formatNumber(total),
                    fill: c.text,
                    fontSize: 20,
                    fontWeight: 600,
                    textAlign: "center" as const,
                  },
                },
                {
                  type: "text" as const,
                  left: "center",
                  top: "52%",
                  style: {
                    text: total === 1 ? "clique" : "cliques",
                    fill: c.muted,
                    fontSize: 11,
                    textAlign: "center" as const,
                  },
                },
              ]
            : [],
      };
    },
    [items, ariaLabel],
  );

  if (!items.length) return null;
  return <EChart option={option} height={height} ariaLabel={ariaLabel} />;
}

interface BarListProps {
  items: { key: string; clicks: number }[];
  formatKey?: (key: string) => string | ReactNode;
  lead?: (key: string) => ReactNode;
  empty?: string;
  head?: [string, string];
  searchBy?: (key: string) => string;
}

const ROW_PX = 32;

type ScrollEdge = "above" | "below" | "both" | "none";

function useScrollEdge() {
  const [edge, setEdge] = useState<ScrollEdge>("below");
  const onScroll = (e: UIEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const above = el.scrollTop > 1;
    const below = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    setEdge(above && below ? "both" : above ? "above" : below ? "below" : "none");
  };
  return { edge, onScroll };
}

const EDGE_FADE = {
  below: "sm:[mask-image:linear-gradient(to_bottom,black_calc(100%-24px),transparent)]",
  above: "sm:[mask-image:linear-gradient(to_bottom,transparent,black_16px)]",
  both: "sm:[mask-image:linear-gradient(to_bottom,transparent,black_16px,black_calc(100%-24px),transparent)]",
  none: "",
} satisfies Record<ScrollEdge, string>;

function scrollBox(edge: ScrollEdge): string {
  return cn("overscroll-contain sm:overflow-y-auto sm:pb-3", EDGE_FADE[edge]);
}

export function BarList({
  items,
  formatKey = (k) => k,
  lead,
  empty = "Nada registrado neste período ainda.",
  head,
  limit,
}: Omit<BarListProps, "searchBy"> & {
  limit?: number;
}) {
  const { edge, onScroll } = useScrollEdge();
  const max = Math.max(1, ...items.map((i) => i.clicks));
  if (!items.length) return <p className="py-4 text-sm text-pretty text-muted">{empty}</p>;
  const scrolls = limit !== undefined && items.length > limit;
  return (
    <div className="flex flex-col">
      {head && (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 pb-1 text-xs text-muted">
          <span>{head[0]}</span>
          <span className="text-right">{head[1]}</span>
        </div>
      )}
      <div
        className={cn(
          "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 text-sm",
          scrolls && scrollBox(edge),
        )}
        style={scrolls ? { maxHeight: `${limit * ROW_PX + 12}px` } : undefined}
        onScroll={onScroll}
      >
        {items.map((item, i) => (
          <div
            key={item.key}
            className={cn("group contents", scrolls && i >= limit && "max-sm:hidden")}
          >
            <div className="relative flex h-[30px] min-w-0 items-center gap-2 px-2">
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 left-0 rounded-md bg-chart/10 transition-colors duration-150 ease-out [@media(hover:hover)]:group-hover:bg-chart/20"
                style={{ width: item.clicks ? `${Math.max(2, (item.clicks / max) * 100)}%` : 0 }}
              />
              {lead && <span className="relative flex shrink-0">{lead(item.key)}</span>}
              <span className="relative min-w-0 truncate">{formatKey(item.key)}</span>
            </div>
            <span className="tnum pr-1 text-right">{formatNumber(item.clicks)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function searchText(key: string, list: BarListProps): string {
  return list.searchBy?.(key) ?? key;
}

function BarListDialog({
  title,
  open,
  onOpenChange,
  ...list
}: BarListProps & { title: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [query, setQuery] = useState("");
  // Open on the search, but not on a phone, where focus would put the keyboard over the sheet.
  const search = useRef<HTMLInputElement>(null);
  const phone = usePhone();
  const typed = useDeferredValue(query.trim().toLowerCase());
  const shown = typed
    ? list.items.filter((i) => searchText(i.key, list).toLowerCase().includes(typed))
    : list.items;
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      initialFocus={phone ? undefined : search}
    >
      <div className="flex flex-col">
        <span className="sticky -top-1 z-10 -mt-1 block bg-surface pt-1 pb-3">
          <IconSearch
            size={15}
            aria-hidden
            className="pointer-events-none absolute top-[calc(50%-4px)] left-3 z-10 -translate-y-1/2 text-muted"
          />
          <Input
            ref={search}
            type="search"
            value={query}
            placeholder={`Buscar ${title.toLowerCase()}`}
            aria-label={`Buscar ${title.toLowerCase()}`}
            className="pl-9"
            onChange={(e) => setQuery(e.target.value)}
          />
        </span>
        <BarList {...list} items={shown} empty={`Nada corresponde a “${query.trim()}”.`} />
      </div>
    </Dialog>
  );
}

function ShowAll({ title, ...list }: BarListProps & { title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="cursor-pointer rounded text-xs text-muted transition-colors duration-150 ease-out [@media(hover:hover)]:hover:text-text"
      >
        Mostrar tudo {list.items.length}
      </button>
      <BarListDialog title={title} open={open} onOpenChange={setOpen} {...list} />
    </>
  );
}

export function listTab({
  value,
  label,
  icon,
  limit,
  ...list
}: BarListProps & {
  value: string;
  label: string;
  icon?: ComponentType<{ size?: number; className?: string }>;
  limit?: number;
}) {
  const more = limit !== undefined && list.items.length > limit;
  return {
    value,
    label,
    icon,
    panel: <BarList {...list} limit={limit} />,
    end: more ? <ShowAll title={label} {...list} /> : undefined,
  };
}

export function LinkBarLabel({
  slug,
  title,
  domain,
}: {
  slug: string;
  title?: string;
  domain?: string | null;
}) {
  return (
    <HrefLink
      href={linkPagePath({ slug, domain })}
      title={title ? `/${slug} · ${title}` : `/${slug}`}
      className="[@media(hover:hover)]:hover:underline"
    >
      <span className="font-mono text-[13px]">/{slug}</span>
      {title && <span className="text-muted"> {title}</span>}
    </HrefLink>
  );
}

export interface ChartFigure {
  label: string;
  value: ReactNode;
  delta?: DeltaValue | null;
}

export function StatsChart({ figures, children }: { figures: ChartFigure[]; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-surface smooth-shadow-ring-xs">
      <dl className="flex flex-wrap gap-1 p-1.5">
        {figures.map((f) => (
          <div
            key={f.label}
            className="flex min-w-[40%] flex-1 flex-col gap-0.5 px-2.5 py-2 sm:min-w-0"
          >
            <dt className="truncate text-xs text-muted">{f.label}</dt>
            <dd className="tnum flex min-w-0 items-baseline gap-2 text-xl leading-tight font-semibold tracking-tight">
              <span className="truncate">{f.value}</span>
              {f.delta && f.delta.pct !== null && <DeltaBadge pct={f.delta.pct} />}
            </dd>
          </div>
        ))}
      </dl>
      <div className="px-4 pt-1 pb-3">{children}</div>
    </div>
  );
}

function DeltaBadge({ pct }: { pct: number }) {
  const up = pct > 0;
  const flat = pct === 0;
  const color = flat ? "text-butter" : up ? "text-accent-2" : "text-danger";
  const Arrow = up ? IconArrowUp : IconArrowDown;
  return (
    <span
      title="Comparado ao período anterior, mesma duração"
      className={`tnum inline-flex items-center gap-0.5 text-xs font-medium ${color}`}
    >
      {!flat && <Arrow aria-hidden size={12} stroke={2.25} />}
      <span className="sr-only">{flat ? "Sem mudança" : up ? "Subiu" : "Caiu"}</span>
      {formatPercentPoints(Math.abs(pct))}
    </span>
  );
}

const placeName = (code: string) => (code === "unknown" ? "Desconhecido" : countryName(code));

// Nine rows of ROW_PX run as tall as the map and its footnote.
const MAP_HEIGHT = { desk: 270, phone: 220 };
const MAP_ROWS = { desk: 9, phone: 7 };

export function PlacesPanel({
  countries,
  cities = [],
  period,
  className,
}: {
  countries: TopEntry[];
  cities?: TopEntry[];
  period?: string;
  className?: string;
}) {
  const phone = usePhone();
  const list = listTab({
    value: "countries",
    label: "Países",
    icon: IconWorld,
    items: countries,
    formatKey: placeName,
    searchBy: placeName,
    lead: (code) => <Flag code={code} />,
    limit: phone ? MAP_ROWS.phone : MAP_ROWS.desk,
    empty: "O país de onde veio cada clique aparece aqui. Nenhum endereço IP é guardado.",
  });
  return (
    <PanelTabs
      className={className}
      end={period}
      tabs={[
        {
          ...list,
          panel: countries.length ? (
            <div className="grid grid-cols-1 gap-x-7 gap-y-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] md:items-start">
              <CountryMap
                countries={countries.filter((c) => c.key !== "unknown")}
                height={phone ? MAP_HEIGHT.phone : MAP_HEIGHT.desk}
              />
              {list.panel}
            </div>
          ) : (
            list.panel
          ),
        },
        listTab({
          value: "cities",
          label: "Cidades",
          icon: IconMapPin,
          items: cities,
          limit: phone ? MAP_ROWS.phone : MAP_ROWS.desk,
          empty:
            "A cidade aproximada de cada clique aparece aqui quando a rede informa. Nenhum endereço IP é guardado.",
        }),
      ]}
    />
  );
}
