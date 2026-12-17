import { useCallback, useMemo, useState } from "react";
import { formatNumber } from "@/shared/format";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import { whereNumeric } from "iso-3166-1";
import type { TopEntry } from "@/shared/types";
import worldTopology from "../data/world-110m.json";
import { chartTooltip, echarts, EChart, type ChartColors } from "./echart";
import { countryName } from "../lib/places";

const worldJson: unknown = worldTopology;
// SAFETY: arquivo TopoJSON local com objeto "countries"; feature() lê só isso.
const world = worldJson as Topology<{ countries: GeometryCollection }>;
// Antártida (ISO 010) fora: ninguém clica de lá e tomava 1/5 da altura.
const features = feature(world, world.objects.countries).features.filter(
  (f) => String(f.id) !== "010",
);

const alpha2Of = (id: string | number | undefined) =>
  whereNumeric(String(id).padStart(3, "0"))?.alpha2;

// Mapa mundial registrado uma vez no ECharts, nome = código do país (BR, US...).
let mapRegistered = false;
function registerWorld() {
  if (mapRegistered) return;
  mapRegistered = true;
  const geo = {
    type: "FeatureCollection" as const,
    features: features.map((f) => ({
      ...f,
      properties: { name: alpha2Of(f.id) ?? String(f.id) },
    })),
  };
  // SAFETY: GeoJSON montado do TopoJSON local; registerMap aceita FeatureCollection.
  echarts.registerMap("mundo", geo as never);
}

function bboxOf(codes: Set<string>): { center: [number, number]; zoom: number } | null {
  let minX = 180;
  let maxX = -180;
  let minY = 90;
  let maxY = -90;
  let found = false;
  for (const f of features) {
    const code = alpha2Of(f.id);
    if (!code || !codes.has(code)) continue;
    const rings =
      f.geometry.type === "Polygon"
        ? f.geometry.coordinates
        : f.geometry.type === "MultiPolygon"
          ? f.geometry.coordinates.flat()
          : [];
    for (const ring of rings) {
      for (const [x, y] of ring) {
        if (x === undefined || y === undefined) continue;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        found = true;
      }
    }
  }
  if (!found) return null;
  const spanX = Math.max(20, maxX - minX);
  const spanY = Math.max(14, maxY - minY);
  const zoom = Math.min(6, Math.max(1.15, Math.min(300 / spanX, 130 / spanY)));
  return { center: [(minX + maxX) / 2, (minY + maxY) / 2], zoom };
}

/** Tom do mapa/heatmap: raiz quadrada da participação, nas cores do projeto. */
export const shade = (share: number) =>
  `color-mix(in oklab, var(--accent) ${Math.round(Math.sqrt(share) * 100)}%, color-mix(in oklab, var(--chart) 45%, var(--surface-2)))`;

function outsideLine(countries: number, clicks: number): string {
  const places = countries === 1 ? "país" : "países";
  return `+${countries} ${places} fora, ${formatNumber(clicks)} ${clicks === 1 ? "clique" : "cliques"}`;
}

// Mapa coroplético em Apache ECharts: cor = cliques (raiz quadrada pra país
// pequeno não sumir), zoom nos países que concentram 90% dos cliques.
export function CountryMap({ countries: data, height }: { countries: TopEntry[]; height: number }) {
  const [worldView, setWorldView] = useState(false);
  registerWorld();

  const { max, frame, outside } = useMemo(() => {
    const ranked = [...data].filter((d) => d.clicks > 0).sort((a, b) => b.clicks - a.clicks);
    const total = ranked.reduce((sum, d) => sum + d.clicks, 0);
    let seen = 0;
    const core = ranked.filter((d) => {
      const keep = seen < total * 0.9;
      seen += d.clicks;
      return keep;
    });
    const box = bboxOf(new Set(core.map((d) => d.key)));
    const coreKeys = new Set(core.map((d) => d.key));
    const off = ranked.filter((d) => !coreKeys.has(d.key));
    return {
      max: Math.max(1, ...data.map((d) => d.clicks)),
      frame: box && box.zoom > 1.2 ? box : null,
      outside: { countries: off.length, clicks: off.reduce((sum, d) => sum + d.clicks, 0) },
    };
  }, [data]);

  const option = useCallback(
    (c: ChartColors) => ({
      animationDuration: 450,
      tooltip: {
        ...chartTooltip(c),
        trigger: "item" as const,
        formatter: (p: { name: string; value?: number }) => {
          const clicks = Math.round((p.value ?? 0) ** 2);
          return `${countryName(p.name)}<br/><strong>${formatNumber(clicks)}</strong> ${clicks === 1 ? "clique" : "cliques"}`;
        },
      },
      visualMap: {
        show: false,
        min: 0,
        max: Math.sqrt(max),
        inRange: { color: [c.surface2, c.chart, c.accent] },
      },
      series: [
        {
          name: "Cliques por país",
          type: "map" as const,
          map: "mundo",
          roam: false,
          selectedMode: false,
          layoutCenter: ["50%", "50%"] satisfies [string, string],
          layoutSize: "104%",
          center: !worldView && frame ? frame.center : undefined,
          zoom: !worldView && frame ? frame.zoom : 1.18,
          itemStyle: { areaColor: c.surface2, borderColor: c.surface, borderWidth: 0.6 },
          emphasis: {
            label: { show: false },
            itemStyle: { areaColor: c.accent, borderColor: c.surface },
          },
          select: { disabled: true },
          data: data.map((d) => ({ name: d.key, value: Math.sqrt(d.clicks) })),
        },
      ],
    }),
    [data, max, frame, worldView],
  );

  if (!data.length) return <p className="py-4 text-sm text-muted">Ainda sem dados</p>;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <EChart option={option} height={height} ariaLabel="Cliques por país" />
      {frame && (
        <div className="flex items-center justify-between gap-3 text-xs text-muted">
          <button
            type="button"
            onClick={() => setWorldView(!worldView)}
            className="cursor-pointer rounded transition-colors duration-150 ease-out [@media(hover:hover)]:hover:text-text"
          >
            {worldView ? "Dar zoom nos cliques" : "Mostrar o mundo"}
          </button>
          {!worldView && outside.countries > 0 && (
            <span className="tnum">{outsideLine(outside.countries, outside.clicks)}</span>
          )}
        </div>
      )}
    </div>
  );
}
