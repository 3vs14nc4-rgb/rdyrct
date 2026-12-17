import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { BarChart, LineChart, MapChart, PieChart } from "echarts/charts";
import {
  GridComponent,
  LegendComponent,
  TooltipComponent,
  VisualMapComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { EChartsCoreOption } from "echarts/core";

// Apache ECharts sob demanda: só os gráficos/componentes usados entram no bundle.
echarts.use([
  LineChart,
  BarChart,
  PieChart,
  MapChart,
  GridComponent,
  TooltipComponent,
  VisualMapComponent,
  LegendComponent,
  CanvasRenderer,
]);

export { echarts };

export interface ChartColors {
  chart: string;
  accent: string;
  accent2: string;
  butter: string;
  sky: string;
  danger: string;
  text: string;
  muted: string;
  border: string;
  surface: string;
  surface2: string;
  placeholder: string;
}

function readColors(): ChartColors {
  const style = getComputedStyle(document.documentElement);
  const v = (name: string) => style.getPropertyValue(name).trim();
  return {
    chart: v("--chart"),
    accent: v("--accent"),
    accent2: v("--accent-2"),
    butter: v("--butter"),
    sky: v("--sky"),
    danger: v("--danger"),
    text: v("--text"),
    muted: v("--muted"),
    border: v("--border"),
    surface: v("--surface"),
    surface2: v("--surface-2"),
    placeholder: v("--placeholder"),
  };
}

// Tooltip padrão PT-BR nas cores do projeto.
export function chartTooltip(c: ChartColors) {
  return {
    trigger: "axis" as const,
    backgroundColor: c.surface,
    borderColor: c.border,
    borderWidth: 1,
    textStyle: { color: c.text, fontSize: 12 },
    axisPointer: { lineStyle: { color: c.placeholder, type: "dashed" as const } },
    extraCssText: "border-radius:10px;box-shadow:0 8px 24px rgb(0 0 0 / 0.14);",
  };
}

export function EChart({
  option,
  height = 180,
  ariaLabel,
}: {
  option: (colors: ChartColors) => EChartsCoreOption;
  height?: number;
  ariaLabel: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const build = useRef(option);
  build.current = option;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const chart = echarts.init(el, undefined, { renderer: "canvas" });
    const apply = () => chart.setOption(build.current(readColors()), { notMerge: true });
    apply();
    const resize = new ResizeObserver(() => chart.resize());
    resize.observe(el);
    // Claro/escuro: relê as cores do tema e redesenha.
    const theme = new MutationObserver(apply);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      resize.disconnect();
      theme.disconnect();
      chart.dispose();
    };
  }, []);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    echarts.getInstanceByDom(el)?.setOption(option(readColors()), { notMerge: true });
  }, [option]);

  return <div ref={host} role="img" aria-label={ariaLabel} style={{ height, width: "100%" }} />;
}
