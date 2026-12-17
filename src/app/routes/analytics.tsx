import { useState } from "react";
import { formatNumber, formatPercentPoints } from "@/shared/format";
import { settle } from "../lib/route-preload";
import {
  IconArrowBackUp,
  IconClick,
  IconChartLine,
  IconClock,
  IconDevices,
  IconPlayerPause,
  IconRoute,
  IconSourceCode,
  IconSpeakerphone,
  IconTrendingDown,
} from "@tabler/icons-react";
import type { QueryClient } from "@tanstack/react-query";
import { clickUsageQuery, linksQuery, useCurrentUser, useClickUsage, useLinks } from "../lib/hooks";
import { canWriteOrg } from "../lib/org-limits";
import { NewLinkButton, useNewLink } from "../components/new-link-host";
import { useCurrentOrg } from "../lib/current-org";
import { type OrgStats, type StatsLinkRef, type UserOrg } from "@/shared/types";
import { WhenHeatmap } from "../components/when-heatmap";
import {
  AreaChart,
  BarList,
  DonutChart,
  listTab,
  LinkBarLabel,
  PlacesPanel,
  StatsChart,
  type ChartFigure,
} from "../components/charts";
import { linkPagePath } from "../lib/link-display";
import { dayTick, hourTick } from "../lib/dates";
import { RangeControl } from "../components/range-control";
import { SourceTile } from "../components/source-tile";
import { PanelTabs } from "../ui/tabs";
import { Button } from "../ui/button";
import { cn } from "../ui/cn";
import { useToast } from "../ui/toast";
import { copyToClipboard } from "../lib/clipboard";
import { linkDisplayTitle } from "../lib/link-display";
import { AnalyticsSkeleton } from "../components/skeletons";
import { NoOrgState } from "../components/no-org";
import { ClickCapBanner } from "../components/over-limit";
import { ExportCsvButton } from "../components/export-csv-button";
import { PageHeader, SlugLink } from "../ui/misc";
import {
  PRESET_24H,
  PRESET_30D,
  PRESET_365D,
  PRESET_7D,
  clicksPerLink,
  deviceLabel,
  sourceLabel,
  insightStatsQuery,
  useInsightStats,
  type RangePreset,
} from "../lib/insights-data";

const RANGE_PRESETS = [PRESET_24H, PRESET_7D, PRESET_30D, PRESET_365D] as const;

const NEWEST_LINK = { limit: 1 };

export function preload(qc: QueryClient, orgId: string) {
  const stats = qc.ensureQueryData(insightStatsQuery(orgId)).then(async (s) => {
    if (!s.everClicked && s.totalLinks > 0)
      await qc.ensureQueryData(linksQuery(orgId, NEWEST_LINK));
  });
  return settle([stats, qc.ensureQueryData(clickUsageQuery(orgId))]);
}

const CARD_ROWS = 7;

function SourcesPanel({ s, period }: { s: OrgStats; period?: string }) {
  const utm = [
    {
      value: "campaigns",
      label: "Campanhas",
      icon: IconSpeakerphone,
      items: s.campaigns.map((c) => ({ key: c.campaign, clicks: c.clicks })),
    },
    {
      value: "sources",
      label: "Fontes",
      icon: IconSourceCode,
      items: s.sources.map((x) => ({ key: x.source, clicks: x.clicks })),
    },
    {
      value: "mediums",
      label: "Meios",
      icon: IconRoute,
      items: s.mediums.map((x) => ({ key: x.medium, clicks: x.clicks })),
    },
  ].filter((g) => g.items.length > 0);
  return (
    <PanelTabs
      end={period}
      tabs={[
        listTab({
          value: "referrers",
          label: "Origens",
          icon: IconArrowBackUp,
          items: s.referrers,
          formatKey: sourceLabel,
          lead: (key) => <SourceTile source={key} />,
          limit: CARD_ROWS,
          empty: "De onde as pessoas clicaram aparece aqui.",
        }),
        ...utm.map((g) =>
          listTab({
            value: g.value,
            label: g.label,
            icon: g.icon,
            items: g.items,
            limit: CARD_ROWS,
          }),
        ),
      ]}
    />
  );
}

function LinksPanel({ s }: { s: OrgStats }) {
  const linkList = (rows: (StatsLinkRef & { suffix: string })[], empty: string) =>
    rows.length ? (
      <ul className="flex flex-col">
        {rows.map((l) => (
          <li
            key={l.id}
            className="flex h-8 items-center justify-between gap-3 text-sm [&+&]:shadow-[inset_0_1px_0_var(--border)]"
          >
            <SlugLink to={linkPagePath(l)} slug={l.slug} title={l.title} />
            <span className="tnum shrink-0 text-xs text-muted">{l.suffix}</span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="py-2 text-sm text-pretty text-muted">{empty}</p>
    );
  return (
    <PanelTabs
      tabs={[
        listTab({
          value: "top",
          label: "Links mais clicados",
          icon: IconClick,
          empty: "Seus links mais acessados aparecem aqui quando começarem a receber cliques.",
          items: s.topLinks.map((l) => ({ key: l.id, clicks: l.clicks })),
          limit: CARD_ROWS,
          formatKey: (id) => {
            const link = s.topLinks.find((l) => l.id === id);
            return link ? (
              <LinkBarLabel slug={link.slug} title={link.title} domain={link.domain} />
            ) : (
              id
            );
          },
          searchBy: (id) => {
            const link = s.topLinks.find((l) => l.id === id);
            return link ? `${link.slug} ${link.title}` : id;
          },
        }),
        {
          value: "decaying",
          label: "Caindo",
          icon: IconTrendingDown,
          panel: linkList(
            s.decayingLinks.map((l) => ({
              ...l,
              suffix: `${formatPercentPoints(l.drop)} menos cliques`,
            })),
            "Nenhum link perdeu metade dos cliques esta semana.",
          ),
        },
        {
          value: "dead",
          label: "Parados",
          icon: IconPlayerPause,
          panel: linkList(
            s.deadLinks.map((l) => ({ ...l, suffix: "Sem cliques há 30 dias" })),
            "Todo link teve clique nos últimos 30 dias.",
          ),
        },
      ]}
    />
  );
}

/** Breakdowns read daily rollups, so in the 24-hour view they cover today's UTC day, not the last 24 hours. */
function breakdownPeriod(bucket: "day" | "hour"): string | undefined {
  return bucket === "hour" ? "Hoje (UTC)" : undefined;
}

function analyticsFigures(s: OrgStats): ChartFigure[] {
  const perLink = clicksPerLink(s);
  return [
    { label: "Cliques", value: formatNumber(s.totalClicks), delta: s.totalClicksDelta },
    { label: "Links clicados", value: formatNumber(s.linksClicked), delta: s.linksClickedDelta },
    { label: "Países", value: formatNumber(s.countryCount) },
    ...(perLink
      ? [{ label: "Cliques por link", value: formatNumber(perLink.value), delta: perLink.delta }]
      : []),
  ];
}

function rangeSub(s: OrgStats) {
  return `Todos os links · ${s.bucket === "hour" ? "últimas 24 horas" : `últimos ${s.rangeDays} dias`}`;
}

function AnalyticsReport({
  stats: s,
  maxDays,
  range,
  onRangeChange,
  updating,
}: {
  stats: OrgStats;
  maxDays: number;
  range: RangePreset | null;
  onRangeChange: (range: RangePreset) => void;
  updating: boolean;
}) {
  const period = breakdownPeriod(s.bucket);
  const hourly = s.bucket === "hour";
  const timing = !hourly && s.heatmap.length > 0;
  return (
    <div>
      <PageHeader
        title="Estatísticas"
        help="Cliques por período, origem e aparelho. As setas comparam com o período anterior de mesma duração."
        sub={rangeSub(s)}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <RangeControl
              presets={RANGE_PRESETS}
              maxDays={maxDays}
              days={range?.days ?? s.rangeDays}
              bucket={range ? (range.bucket ?? "day") : s.bucket}
              onChange={onRangeChange}
            />
            <ExportCsvButton stats={s} scope="analytics" days={range?.days ?? s.rangeDays} />
          </div>
        }
      />
      <ClickCapBanner />
      <div
        aria-busy={updating}
        className={cn(
          "flex flex-col gap-6 transition-opacity duration-200 ease-out",
          updating && "opacity-60",
        )}
      >
        <StatsChart figures={analyticsFigures(s)}>
          <div key={`${s.rangeDays}-${s.bucket}`} className="chart-in">
            <AreaChart
              data={hourly ? s.hourSeries : s.series}
              tickFormat={hourly ? hourTick : dayTick}
            />
          </div>
        </StatsChart>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <LinksPanel s={s} />
          <SourcesPanel s={s} period={period} />
          <PlacesPanel
            countries={s.countries}
            cities={s.cities}
            period={period}
            className="lg:col-span-2"
          />
          <PanelTabs
            className={cn(!timing && "lg:col-span-2")}
            end={period}
            tabs={[
              {
                value: "devices",
                label: "Aparelhos",
                icon: IconDevices,
                panel: s.devices.length ? (
                  <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <DonutChart
                      items={s.devices.map((d) => ({
                        key: deviceLabel(d.key),
                        clicks: d.clicks,
                      }))}
                      ariaLabel="Cliques por aparelho"
                    />
                    <BarList items={s.devices} formatKey={deviceLabel} />
                  </div>
                ) : (
                  <BarList
                    items={s.devices}
                    formatKey={deviceLabel}
                    empty="Celular, computador ou tablet, contado aqui quando os cliques chegam."
                  />
                ),
              },
            ]}
          />
          {timing && (
            <PanelTabs
              end="UTC"
              tabs={[
                {
                  value: "when",
                  label: "Quando",
                  icon: IconClock,
                  panel: <WhenHeatmap data={s.heatmap} />,
                },
              ]}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function GhostChart() {
  return (
    <svg
      viewBox="0 0 520 90"
      aria-hidden
      className="h-20 w-full max-w-[440px]"
      preserveAspectRatio="none"
    >
      <path
        d="M0,70 C26.7,66 53.3,58 80,58 C106.7,58 133.3,66 160,64 C186.7,62 213.3,40 240,40 C266.7,40 293.3,50 320,48 C346.7,46 373.3,22 400,22 C440,22 480,30 520,30"
        fill="none"
        stroke="var(--border)"
        strokeWidth="2.5"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <line x1="0" x2="520" y1="88" y2="88" stroke="var(--border)" strokeOpacity="0.6" />
    </svg>
  );
}

function CopyNewestLink({ orgId }: { orgId: string }) {
  const toast = useToast();
  const newest = useLinks(orgId, NEWEST_LINK).data?.items[0];
  if (!newest) return null;
  return (
    <Button
      variant="outline"
      onClick={() =>
        void copyToClipboard(newest.url, toast, {
          success: `Copiado ${linkDisplayTitle(newest.url)}`,
        }).catch(() => undefined)
      }
    >
      Copie seu link mais novo
    </Button>
  );
}

function NoClicksYet({
  org,
  stats: s,
  hasLinks,
  range,
  onRangeChange,
}: {
  org: UserOrg;
  stats: OrgStats;
  hasLinks: boolean;
  range: RangePreset | null;
  onRangeChange: (range: RangePreset) => void;
}) {
  const { openNewLink } = useNewLink();
  const canWrite = canWriteOrg(org.role, org.locked);
  return (
    <div>
      <PageHeader
        title="Estatísticas"
        help="Cliques por período, origem e aparelho. As setas comparam com o período anterior de mesma duração."
        sub={rangeSub(s)}
        action={
          <RangeControl
            presets={RANGE_PRESETS}
            maxDays={org.limits.analyticsDays}
            days={range?.days ?? s.rangeDays}
            bucket={range ? (range.bucket ?? "day") : s.bucket}
            onChange={onRangeChange}
          />
        }
      />
      <div className="flex flex-col items-center gap-2.5 rounded-xl px-4 py-9 text-center smooth-shadow-ring-xs sm:px-6 sm:py-12">
        <GhostChart />
        <span className="grid size-11 place-items-center rounded-xl bg-bg text-muted">
          <IconChartLine size={20} stroke={1.75} aria-hidden />
        </span>
        <h2 className="text-base font-semibold">Nenhum clique ainda</h2>
        <p className="max-w-[44ch] text-sm text-pretty text-muted">
          Cliques por dia, links principais, países, fontes e aparelhos aparecem aqui quando alguém
          abrir um dos seus links.
        </p>
        <div className="mt-1">
          {hasLinks ? (
            <CopyNewestLink orgId={org.id} />
          ) : (
            canWrite && <NewLinkButton onClick={openNewLink} />
          )}
        </div>
      </div>
    </div>
  );
}

function AnalyticsForOrg({ org }: { org: UserOrg }) {
  const [range, setRange] = useState<RangePreset | null>(null);
  const stats = useInsightStats(org.id, range?.days, range?.bucket);
  useClickUsage(org.id);

  if (stats.isLoading) return <AnalyticsSkeleton />;
  if (!stats.data)
    return <p className="text-sm text-danger">Não deu para carregar as estatísticas.</p>;
  if (!stats.data.everClicked)
    return (
      <NoClicksYet
        org={org}
        stats={stats.data}
        hasLinks={stats.data.totalLinks > 0}
        range={range}
        onRangeChange={setRange}
      />
    );
  return (
    <AnalyticsReport
      stats={stats.data}
      maxDays={org.limits.analyticsDays}
      range={range}
      onRangeChange={setRange}
      updating={stats.isPlaceholderData}
    />
  );
}

export function Analytics() {
  const { org } = useCurrentOrg();
  const currentUser = useCurrentUser();

  if (currentUser.isLoading) return <AnalyticsSkeleton />;
  if (!org) return <NoOrgState />;
  return <AnalyticsForOrg org={org} />;
}
