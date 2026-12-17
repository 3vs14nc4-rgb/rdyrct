import { useState, type ReactNode } from "react";
import { formatDayTick, formatPercentPoints } from "@/shared/format";
import {
  IconAlertTriangle,
  IconBuilding,
  IconChartPie,
  IconLink,
  IconShield,
  IconTable,
  IconUserPlus,
  IconUsers,
} from "@tabler/icons-react";
import { settle } from "../../lib/route-preload";
import { ArrowUp } from "@/app/ui/icons";
import { AreaChart, BarList } from "../../components/charts";
import { PanelTabs } from "../../ui/tabs";
import { AdminUsageSkeleton } from "../../components/skeletons";
import { cn } from "../../ui/cn";
import { linkLabel } from "./util";
import type { SeriesPoint } from "@/shared/types";
import { shortDate } from "../../lib/dates";
import type { QueryClient } from "@tanstack/react-query";
import { adminUsageQuery, useAdminUsageRange, type AdminUsageData } from "../../lib/admin-data";
import { SectionHeading, fullNumber } from "./admin-kit";
import { rangeDays, usageDaysFrom, useUsageRange } from "./usage-range";

const dayTick = formatDayTick;

function Chart({ data, height }: { data: SeriesPoint[]; height?: number }) {
  return <AreaChart data={data} tickFormat={dayTick} height={height} />;
}

function perDay(running: SeriesPoint[]): SeriesPoint[] {
  return running
    .slice(1)
    .map((point, i) => ({ day: point.day, clicks: point.clicks - (running[i]?.clicks ?? 0) }));
}

const total = (series: SeriesPoint[]) => series.reduce((sum, p) => sum + p.clicks, 0);

type KpiId = "users" | "paid" | "orgs" | "links" | "clicks";

interface Kpi {
  id: KpiId;
  label: string;
  value: number;
  note?: ReactNode;
  series: SeriesPoint[] | null;
  per: string;
}

function Added({ n, days }: { n: number; days: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-xs font-medium text-accent-2">
      <ArrowUp size={12} aria-hidden />
      {fullNumber(n)}
      <span className="sr-only"> nos últimos {days} dias</span>
    </span>
  );
}

function kpis(s: AdminUsageData, days: number): Kpi[] {
  const signups = s.signups.slice(-days);
  const orgs = perDay(s.cumulativeOrgs).slice(-days);
  const clicks = s.series.slice(-days);
  const links = s.linkSeries.slice(-days);
  const paidShare = s.users > 0 ? Math.round((s.payingUsers / s.users) * 100) : 0;
  return [
    {
      id: "users",
      label: "Usuários",
      value: s.users,
      note: <Added n={total(signups)} days={signups.length} />,
      series: signups,
      per: "Cadastros por dia",
    },
    {
      id: "paid",
      label: "Pagos",
      value: s.payingUsers,
      note: (
        <span className="text-xs font-medium text-muted">
          {formatPercentPoints(paidShare)} dos usuários
        </span>
      ),
      series: s.paidSeries?.slice(-days) ?? null,
      per: "Pessoas pagando, por dia",
    },
    {
      id: "orgs",
      label: "Organizações",
      value: s.orgs,
      note: <Added n={total(orgs)} days={orgs.length} />,
      series: orgs,
      per: "Novas organizações por dia",
    },
    {
      id: "links",
      label: "Links",
      value: s.links,
      note: <Added n={total(links)} days={links.length} />,
      series: links,
      per: "Novos links por dia",
    },
    {
      id: "clicks",
      label: "Cliques",
      value: s.clicks,
      note: <Added n={total(clicks)} days={clicks.length} />,
      series: clicks,
      per: "Cliques por dia",
    },
  ];
}

const CHART_HEIGHT = 200;

function KpiChart({ s, days }: { s: AdminUsageData; days: number }) {
  const [picked, setPicked] = useState<KpiId>("users");
  const figures = kpis(s, days);
  const current = figures.find((f) => f.id === picked) ?? figures[0];
  const short = current?.series && current.series.length < days;
  return (
    <div className="rounded-xl bg-surface smooth-shadow-ring-xs">
      <div
        role="group"
        aria-label="Número para o gráfico"
        className="grid grid-cols-2 gap-1 p-1.5 sm:grid-cols-3 lg:grid-cols-5"
      >
        {figures.map((f) => {
          const on = f.id === picked;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={on}
              onClick={() => setPicked(f.id)}
              className={cn(
                "flex min-w-0 cursor-pointer flex-col items-start gap-0.5 rounded-lg px-2.5 py-2 text-left transition-[background-color,scale] duration-150 ease-out active:scale-[0.98]",
                on ? "bg-bg" : "[@media(hover:hover)]:hover:bg-surface-2/60",
              )}
            >
              <span className="truncate text-xs text-muted">{f.label}</span>
              <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                <span className="tnum text-xl leading-tight font-semibold tracking-tight">
                  {fullNumber(f.value)}
                </span>
                {f.note}
              </span>
            </button>
          );
        })}
      </div>
      <div className="px-4 pt-1 pb-3">
        <p className="mb-1 text-xs text-muted">
          {current?.per}
          {short && current?.series && `, só os últimos ${current.series.length} dias`}
        </p>
        {current?.series && current.series.length > 0 ? (
          <Chart data={current.series} height={CHART_HEIGHT} />
        ) : (
          <div
            className="grid place-items-center rounded-lg bg-surface-2/50 px-6 text-center text-sm text-pretty text-muted"
            style={{ height: CHART_HEIGHT }}
          >
            Ainda não há histórico diário para este número. O total acima está atualizado.
          </div>
        )}
      </div>
    </div>
  );
}

/** Access and money are separate (#82): the plan mix counts comps, "pay" does not. No money here: Polar knows what it charged. */
function PlanMix({ s }: { s: AdminUsageData }) {
  return (
    <PanelTabs
      tabs={[
        {
          value: "plans",
          label: "Mix de planos",
          icon: IconChartPie,
          panel: (
            <>
              <BarList
                head={["Plano", "Usuários"]}
                items={[
                  { key: "Free", clicks: s.planCounts.free },
                  { key: "Hobby", clicks: s.planCounts.hobby },
                  { key: "Pro", clicks: s.planCounts.pro },
                  { key: "Enterprise", clicks: s.planCounts.enterprise },
                ]}
              />
              {/* A comp is how some Hobby and Pro rows were paid for, so a bar of its own would count those people twice. */}
              <p className="mt-3 text-xs text-muted">
                <span className="tnum">{fullNumber(s.compedUsers)}</span> com cortesia.{" "}
                {s.paidConversionRate !== null && (
                  <>
                    <span className="tnum">{formatPercentPoints(s.paidConversionRate, 1)}</span>{" "}
                    pagam.{" "}
                  </>
                )}
                <span className="tnum">{fullNumber(s.payingSubscribers)}</span>{" "}
                {s.payingSubscribers === 1 ? "assinatura" : "assinaturas"}.
              </p>
            </>
          ),
        },
        {
          value: "signups",
          label: "Cadastros",
          icon: IconUserPlus,
          panel: (
            <BarList
              head={["Plano", "Cadastros"]}
              items={[
                { key: "Free", clicks: s.signupsByPlan.free },
                { key: "Hobby", clicks: s.signupsByPlan.hobby },
                { key: "Pro", clicks: s.signupsByPlan.pro },
              ]}
            />
          ),
        },
      ]}
    />
  );
}

function Meter({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="grid h-9 grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm [&+&]:shadow-[inset_0_1px_0_var(--border)]">
      <span className="truncate">{label}</span>
      <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-surface-2">
        <span className="block h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </span>
      <span className="tnum text-right whitespace-nowrap">
        {fullNumber(value)} <span className="text-muted">de {fullNumber(max)}</span>
      </span>
    </div>
  );
}

function WebRisk({ s }: { s: AdminUsageData }) {
  return (
    <PanelTabs
      tabs={[
        {
          value: "web-risk",
          label: "Google Web Risk",
          icon: IconShield,
          panel: (
            <div>
              <Meter label="Consultas hoje" value={s.webRisk.today} max={s.webRisk.perDay} />
              <Meter label="Consultas neste mês" value={s.webRisk.month} max={100_000} />
              <p className="mt-3 text-xs text-pretty text-muted">
                {fullNumber(s.webRisk.perDay)} consultas por dia no total. Cada organização gratuita
                recebe 50 delas; as pagas não têm limite próprio. Um link criado além do limite não
                é conferido na hora; a nova varredura diária chega nele, links gratuitos primeiro.
              </p>
            </div>
          ),
        },
      ]}
    />
  );
}

function Growth({ s }: { s: AdminUsageData }) {
  return (
    <PanelTabs
      end="90 dias"
      tabs={[
        {
          value: "users",
          label: "Total de usuários",
          icon: IconUsers,
          panel: <Chart data={s.cumulativeUsers} />,
        },
        {
          value: "orgs",
          label: "Total de organizações",
          icon: IconBuilding,
          panel: <Chart data={s.cumulativeOrgs} />,
        },
      ]}
    />
  );
}

function TableSize({ s }: { s: AdminUsageData }) {
  const projectedDate =
    s.tableProjectedDays !== null && s.tableProjectedDays > 0
      ? new Date(Date.now() + s.tableProjectedDays * 86400000)
      : null;
  return (
    <>
      <p className="mb-1 text-xs text-muted">
        <span className="tnum">{fullNumber(s.tableSize)}</span> linhas
      </p>
      <Chart data={s.tableGrowth} />
      {projectedDate && s.tableProjectedDays !== null && (
        <p className="mt-3 text-xs text-muted">
          Cerca de <span className="tnum">{fullNumber(s.tableProjectedDays)}</span> dias até o
          limite de 10 GB, por volta de {shortDate(projectedDate)}.
        </p>
      )}
    </>
  );
}

function Health({ s }: { s: AdminUsageData }) {
  return (
    <PanelTabs
      tabs={[
        {
          value: "bots",
          label: `Cliques de robôs · ${s.days}d`,
          panel: <Chart data={s.botSeries} />,
        },
        { value: "table", label: "Tabela de cliques", icon: IconTable, panel: <TableSize s={s} /> },
      ]}
    />
  );
}

function TopLists({ s }: { s: AdminUsageData }) {
  return (
    <PanelTabs
      end={`${s.days} dias`}
      tabs={[
        {
          value: "orgs",
          label: "Organizações principais",
          icon: IconBuilding,
          panel: (
            <BarList
              items={s.topOrgs.map((o) => ({ key: o.id, clicks: o.clicks }))}
              formatKey={(id) => {
                const o = s.topOrgs.find((t) => t.id === id);
                if (!o) return id;
                return (
                  <>
                    {o.name} <span className="text-muted capitalize">{o.plan}</span>
                  </>
                );
              }}
            />
          ),
        },
        {
          value: "links",
          label: "Links principais",
          icon: IconLink,
          panel: (
            <BarList
              items={s.topLinks.map((l) => ({ key: l.id, clicks: l.clicks }))}
              formatKey={(id) => {
                const l = s.topLinks.find((t) => t.id === id);
                if (!l) return id;
                return (
                  <>
                    <span className="font-mono text-xs">{linkLabel(l)}</span>{" "}
                    <span className="text-muted">{l.orgName}</span>
                  </>
                );
              }}
            />
          ),
        },
      ]}
    />
  );
}

function CapCell({ pct, label }: { pct: number; label: string }) {
  const over = pct > 100;
  return (
    <td
      data-label={label}
      className="py-2 pl-3 max-sm:inline-flex max-sm:items-center max-sm:gap-1 max-sm:p-0 max-sm:text-xs max-sm:before:text-muted max-sm:before:content-[attr(data-label)]"
    >
      <span className="flex items-center justify-end gap-2">
        <span className={cn("tnum text-sm", over ? "font-semibold text-danger" : "text-muted")}>
          {formatPercentPoints(pct)}
          {over && " · acima"}
        </span>
        <span
          aria-hidden
          className="h-1.5 w-14 overflow-hidden rounded-full bg-surface-2 max-sm:hidden"
        >
          <span
            className={cn("block h-full rounded-full", pct >= 100 ? "bg-danger" : "bg-accent")}
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        </span>
      </span>
    </td>
  );
}

function PanelTable({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div className="-mx-1 px-1 sm:overflow-x-auto">
      <table className="w-full text-sm max-sm:block sm:min-w-[32rem]">
        <thead className="max-sm:sr-only">
          <tr className="text-xs text-muted [&>th]:pb-2 [&>th]:font-normal">{head}</tr>
        </thead>
        <tbody className="max-sm:block [&>tr]:shadow-[inset_0_1px_0_var(--border)] max-sm:[&>tr]:flex max-sm:[&>tr]:flex-wrap max-sm:[&>tr]:gap-x-4 max-sm:[&>tr]:gap-y-1 max-sm:[&>tr]:py-2.5">
          {children}
        </tbody>
      </table>
    </div>
  );
}

const worst = (c: AdminUsageData["capPressure"][number]) =>
  Math.max(c.linksPct, c.membersPct, c.domainsPct);

const FIRST = 5;

function CapPressure({ s }: { s: AdminUsageData }) {
  const [all, setAll] = useState(false);
  const sorted = [...s.capPressure].sort((a, b) => worst(b) - worst(a));
  const shown = all ? sorted : sorted.slice(0, FIRST);
  const count = s.capPressureTotal ?? sorted.length;
  return (
    <PanelTabs
      end={
        <span className="tnum">
          Mostrando {fullNumber(shown.length)} de {fullNumber(count)}
        </span>
      }
      tabs={[
        {
          value: "caps",
          label: "Acima ou perto do plano",
          icon: IconAlertTriangle,
          panel: (
            <>
              <PanelTable
                head={
                  <>
                    <th className="text-left">Organização</th>
                    <th className="text-left">Plano</th>
                    <th className="text-right">Links</th>
                    <th className="text-right">Membros</th>
                    <th className="text-right">Domínios</th>
                  </>
                }
              >
                {shown.map((c) => (
                  <tr key={c.orgId}>
                    <td className="max-w-48 truncate py-2 font-semibold max-sm:w-[calc(100%-4rem)] max-sm:max-w-none max-sm:p-0">
                      {c.orgName}
                    </td>
                    <td className="py-2 text-muted capitalize max-sm:ml-auto max-sm:p-0">
                      {c.plan}
                    </td>
                    <CapCell pct={c.linksPct} label="Links" />
                    <CapCell pct={c.membersPct} label="Membros" />
                    <CapCell pct={c.domainsPct} label="Domínios" />
                  </tr>
                ))}
              </PanelTable>
              {sorted.length > FIRST && (
                <button
                  type="button"
                  aria-expanded={all}
                  onClick={() => setAll((v) => !v)}
                  className="mt-2 inline-flex h-8 cursor-pointer items-center rounded-lg px-2 text-sm font-medium text-accent transition-[background-color,scale] duration-150 ease-out active:scale-[0.97] [@media(hover:hover)]:hover:bg-surface-2"
                >
                  {all ? "Mostrar os 5 piores" : `Mostrar todos os ${fullNumber(sorted.length)}`}
                </button>
              )}
            </>
          ),
        },
      ]}
    />
  );
}

function Anomalies({ s }: { s: AdminUsageData }) {
  return (
    <PanelTabs
      tabs={[
        {
          value: "anomalies",
          label: "Tráfego incomum",
          icon: IconAlertTriangle,
          panel: (
            <PanelTable
              head={
                <>
                  <th className="text-left">Organização</th>
                  <th className="text-right">Cliques · 24h</th>
                  <th className="text-right">Média diária · 14d</th>
                  <th className="text-right">Proporção</th>
                </>
              }
            >
              {s.anomalies.map((a) => (
                <tr key={a.orgId}>
                  <td className="max-w-48 truncate py-2 font-semibold max-sm:w-full max-sm:max-w-none max-sm:p-0">
                    {a.orgName}
                  </td>
                  <td className="tnum py-2 text-right max-sm:p-0 max-sm:text-xs">
                    <span className="text-muted sm:hidden">24h </span>
                    {fullNumber(a.clicks24h)}
                  </td>
                  <td className="tnum py-2 text-right text-muted max-sm:p-0 max-sm:text-xs">
                    <span className="sm:hidden">Média </span>
                    {a.avg14d}
                  </td>
                  <td className="tnum py-2 text-right font-semibold text-danger max-sm:p-0 max-sm:text-xs">
                    {a.ratio}x
                  </td>
                </tr>
              ))}
            </PanelTable>
          ),
        },
      ]}
    />
  );
}

export const preload = (qc: QueryClient, searchStr: string) =>
  settle([qc.ensureQueryData(adminUsageQuery(usageDaysFrom(searchStr)))]);

export function AdminUsagePage() {
  const [range] = useUsageRange();
  const days = rangeDays(range);
  const usage = useAdminUsageRange(days);
  if (usage.isLoading) return <AdminUsageSkeleton />;
  if (!usage.data) return <p className="text-sm text-danger">Não deu para carregar o uso.</p>;
  const s = usage.data;

  return (
    <div className="flex flex-col gap-6">
      <SectionHeading>Uso</SectionHeading>
      <KpiChart s={s} days={days} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <PlanMix s={s} />
        <WebRisk s={s} />
      </div>
      {s.capPressure.length > 0 && <CapPressure s={s} />}
      <TopLists s={s} />
      {s.anomalies.length > 0 && <Anomalies s={s} />}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Growth s={s} />
        <Health s={s} />
      </div>
    </div>
  );
}
