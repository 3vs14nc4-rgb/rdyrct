import { linkFieldError } from "../lib/link-field-errors";
import { useEffect, useState } from "react";
import { morphKey, morphPart, setMorphLink } from "../lib/link-morph";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  IconArrowBackUp,
  IconDevices,
  IconFlask,
  IconHeartCheck,
  IconInfoCircle,
  IconDots,
  IconExternalLink,
  IconLinkPlus,
  IconPencil,
  IconQrcode,
  IconSpeakerphone,
  IconTrash,
} from "@tabler/icons-react";
import { useSearchParams } from "../lib/router-search";
import { addressesQuery, linksQuery, useLinks, useLinkMutations } from "../lib/hooks";
import { preloadOrgDomains, useOrgLimits } from "../lib/org-limits";
import { settle, type PageContext } from "../lib/route-preload";
import { AreaChart, BarList, listTab, PlacesPanel, StatsChart } from "../components/charts";
import { dayTick } from "../lib/dates";
import { NoOrgState } from "../components/no-org";
import { LinkEditor } from "../components/link-editor";
import { LinkPreviewDialog } from "../components/link-preview-dialog";
import { linkFeatures } from "../lib/links-data";
import { LinkFacts } from "../components/link-detail-side";
import { ExportCsvButton } from "../components/export-csv-button";
import { ShortAddress } from "../components/short-address";
import { displayAddress } from "../lib/display-url";
import { LinkDetailSkeleton } from "../components/skeletons";
import { RangeControl } from "../components/range-control";
import { SourceTile } from "../components/source-tile";
import { QRPreview } from "../components/qr";
import { CreateAliasDialog } from "../components/create-alias-dialog";
import { DeleteLinkDialog } from "../components/delete-link-dialog";
import { Badge } from "../ui/misc";
import { CopyButton } from "../ui/copy-button";
import { Menu, MenuItem, MenuSeparator } from "../ui/menu";
import { PanelTabs } from "../ui/tabs";
import { cn } from "../ui/cn";
import { useToast } from "../ui/toast";
import { copyToClipboard } from "../lib/clipboard";
import { formatNumber } from "../lib/numbers";
import { linkDisplayTitle } from "../lib/link-display";
import { qrFallbacks, resolveQrLook, type OrgQr } from "../lib/org-qr";
import {
  PRESET_30D,
  PRESET_365D,
  PRESET_7D,
  deviceLabel,
  sourceLabel,
  linkInsightStatsQuery,
  useLinkInsightStats,
  type RangePreset,
} from "../lib/insights-data";
import posthog from "../lib/posthog";
import { type LinkDTO, type LinkInput, type LinkStats } from "@/shared/types";
import { OverflowTip } from "@/app/ui/overflow-tip";
import { Tooltip } from "@/app/ui/tooltip";

const LINK_RANGES = [PRESET_7D, PRESET_30D, PRESET_365D] as const;

const rowSearch = (slug: string) => ({ q: slug, limit: 100 });

export function preload(qc: QueryClient, orgId: string, page: PageContext) {
  const slug = page.params.slug ?? null;
  const domain = new URLSearchParams(page.searchStr).get("domain");
  const days = defaultRange(page.org.limits.analyticsDays).days;
  const stats = qc
    .ensureQueryData(linkInsightStatsQuery(orgId, slug, domain, days))
    .then((s) =>
      settle([
        qc.ensureQueryData(linksQuery(orgId, rowSearch(s.slug))),
        qc.ensureQueryData(addressesQuery(orgId, s.id)),
      ]),
    );
  return settle([stats, preloadOrgDomains(qc, page.org, page.user)]);
}

/** The stats answer carries no QR look, UTM tags or pause state, and there is no single-link read,
 * so this searches the list by slug. */
function useLinkRow(orgId: string, s: LinkStats | undefined): LinkDTO | null {
  const links = useLinks(s ? orgId : "", rowSearch(s?.slug ?? ""));
  if (!s) return null;
  return links.data?.items.find((l) => l.id === s.id) ?? null;
}

function QrThumb({
  url,
  link,
  orgQr,
  onOpen,
}: {
  url: string;
  link: LinkDTO | null;
  orgQr: OrgQr;
  onOpen: () => void;
}) {
  const look = resolveQrLook(link ?? {}, orgQr);
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={!link}
      aria-label="Mostrar código QR"
      style={{ background: qrFallbacks(link ?? {}, orgQr).bg }}
      className="shrink-0 cursor-pointer rounded-lg p-0.5 smooth-shadow-ring-xs transition-[scale] duration-200 ease-out active:scale-[0.97] disabled:cursor-default [&_[role=img]]:rounded-none [&_[role=img]]:border-0"
    >
      <QRPreview url={url} size={36} {...look} />
    </button>
  );
}

function LinkMenu({
  s,
  link,
  canWrite,
  onEdit,
  onQr,
  onAlias,
  onDelete,
}: {
  s: LinkStats;
  link: LinkDTO | null;
  canWrite: boolean;
  onEdit: () => void;
  onQr: () => void;
  onAlias: () => void;
  onDelete: () => void;
}) {
  const open = (href: string) => window.open(href, "_blank", "noopener,noreferrer");
  return (
    <Menu
      align="end"
      label="Mais ações"
      trigger={
        <span className="grid size-9 place-items-center rounded-lg text-muted transition-[scale,background-color,color] duration-200 ease-out active:scale-[0.96] [@media(hover:hover)]:hover:bg-surface-2 [@media(hover:hover)]:hover:text-text">
          <IconDots size={16} aria-hidden />
        </span>
      }
    >
      {link && canWrite && (
        <MenuItem onClick={onEdit}>
          <IconPencil size={14} aria-hidden /> Editar link
        </MenuItem>
      )}
      {link && (
        <MenuItem onClick={onQr}>
          <IconQrcode size={14} aria-hidden /> Código QR
        </MenuItem>
      )}
      {link && <MenuSeparator />}
      <MenuItem onClick={() => open(s.url)}>
        <IconExternalLink size={14} aria-hidden /> Abrir link curto
      </MenuItem>
      <MenuItem onClick={() => open(s.destination)}>
        <IconExternalLink size={14} aria-hidden /> Abrir destino
      </MenuItem>
      {canWrite && link && (
        <>
          <MenuItem onClick={onAlias}>
            <IconLinkPlus size={14} aria-hidden /> Adicionar outro link curto
          </MenuItem>
          <MenuSeparator />
          <MenuItem className="text-danger" onClick={onDelete}>
            <IconTrash size={14} aria-hidden /> Apagar link
          </MenuItem>
        </>
      )}
    </Menu>
  );
}

function LinkDetailHeader({
  s,
  orgId,
  link,
  canWrite,
  orgQr,
  range,
  maxDays,
  onRangeChange,
  onEdit,
  onQr,
  onAlias,
  onDelete,
}: {
  s: LinkStats;
  orgId: string;
  link: LinkDTO | null;
  canWrite: boolean;
  orgQr: OrgQr;
  range: RangePreset;
  maxDays: number;
  onRangeChange: (range: RangePreset) => void;
  onEdit: () => void;
  onQr: () => void;
  onAlias: () => void;
  onDelete: () => void;
}) {
  const toast = useToast();
  const address = displayAddress(s.url);
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-x-3 gap-y-4">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="shrink-0" {...morphPart("qr")}>
          <QrThumb url={s.url} link={link} orgQr={orgQr} onOpen={onQr} />
        </span>
        <div className="min-w-0">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
            <OverflowTip content={s.title || address}>
              <h1
                dir={s.title ? "auto" : undefined}
                className="max-w-full truncate text-lg font-semibold tracking-tight"
                {...morphPart("title")}
              >
                {s.title || address}
              </h1>
            </OverflowTip>
            {link?.suspendedAt && (
              <Tooltip content="Pausado. Ele não redireciona até analisarmos. Se for um engano, escreva para o suporte e nós restauramos.">
                <span className="shrink-0">
                  <Badge color="pink">pausado</Badge>
                </span>
              </Tooltip>
            )}
            <span className="flex min-w-0 items-center gap-0.5 self-center">
              <span className="flex min-w-0" {...morphPart("addr")}>
                <ShortAddress url={s.url} slug={s.slug} className="text-sm" />
              </span>
              <CopyButton
                text={s.url}
                label={`Copiar ${s.url}`}
                onCopy={(text) =>
                  copyToClipboard(text, toast, { success: `Copiado ${linkDisplayTitle(text)}` })
                }
              />
            </span>
          </div>
          <LinkFacts orgId={orgId} stats={s} />
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 max-sm:w-full max-sm:flex-wrap">
        <RangeControl
          presets={LINK_RANGES}
          maxDays={maxDays}
          days={range.days}
          bucket="day"
          onChange={onRangeChange}
        />
        <div className="flex items-center gap-2 max-sm:ml-auto">
          <ExportCsvButton stats={s} scope={`link-${s.slug}`} days={s.rangeDays} />
          <div className="w-9">
            <LinkMenu
              s={s}
              link={link}
              canWrite={canWrite}
              onEdit={onEdit}
              onQr={onQr}
              onAlias={onAlias}
              onDelete={onDelete}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

const VARIANT_LABELS = new Map([
  ["a", "Destino A"],
  ["b", "Destino B"],
  ["android", "Android"],
  ["ios", "iPhone"],
  ["pais", "Regra por país"],
]);
function variantLabel(key: string): string {
  return VARIANT_LABELS.get(key) ?? key;
}

function LinkPanels({ s, link }: { s: LinkStats; link: LinkDTO | null }) {
  return (
    <div className="flex flex-col gap-6">
      <PlacesPanel countries={s.countries} cities={s.cities} />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <PanelTabs
          tabs={[
            listTab({
              value: "referrers",
              label: "Referências",
              icon: IconArrowBackUp,
              items: s.referrers,
              formatKey: sourceLabel,
              lead: (key) => <SourceTile source={key} />,
              limit: 7,
              empty: "Onde as pessoas estavam quando abriram este link aparece aqui.",
            }),
            {
              value: "campaigns",
              label: "Campanhas",
              icon: IconSpeakerphone,
              panel: (
                <BarList
                  items={s.campaigns.map((c) => ({ key: c.campaign, clicks: c.clicks }))}
                  empty="Marque este link com utm_campaign e os cliques dele aparecem aqui."
                />
              ),
            },
          ]}
        />
        <PanelTabs
          tabs={[
            {
              value: "devices",
              label: "Aparelhos",
              icon: IconDevices,
              panel: (
                <BarList
                  items={s.devices}
                  formatKey={deviceLabel}
                  empty="Celular, computador ou tablet, contados aqui quando os cliques chegarem."
                />
              ),
            },
            {
              value: "variants",
              label: "Teste A/B",
              icon: IconFlask,
              panel: (
                <BarList
                  items={s.variants}
                  formatKey={variantLabel}
                  empty="Ative um destino B no editor e os cliques de cada versão aparecem aqui."
                />
              ),
            },
            {
              value: "details",
              label: "Detalhes",
              icon: IconInfoCircle,
              panel: (
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                  <dt className="text-muted">Status</dt>
                  <dd>
                    {link?.suspendedAt
                      ? "Pausado"
                      : link?.healthStatus === "quebrado"
                        ? "Destino quebrado"
                        : "Ativo"}
                  </dd>
                  <dt className="text-muted">Criado em</dt>
                  <dd>{new Date(s.createdAt).toLocaleString("pt-BR")}</dd>
                  <dt className="text-muted">Atualizado em</dt>
                  <dd>
                    {link?.updatedAt
                      ? new Date(link.updatedAt).toLocaleString("pt-BR")
                      : "Sem registro"}
                  </dd>
                  <dt className="text-muted">Último clique</dt>
                  <dd>
                    {s.lastClick ? new Date(s.lastClick).toLocaleString("pt-BR") : "Ainda nenhum"}
                  </dd>
                  <dt className="text-muted">Cliques</dt>
                  <dd className="tnum">
                    {formatNumber(s.totalClicks)}
                    {link?.clickLimit ? ` de ${formatNumber(link.clickLimit)}` : ""}
                  </dd>
                  <dt className="text-muted">Validade</dt>
                  <dd>
                    {link?.expiresAt
                      ? new Date(link.expiresAt).toLocaleString("pt-BR")
                      : "Sem validade"}
                  </dd>
                  <dt className="text-muted">Senha</dt>
                  <dd>{link?.hasPassword ? "Com senha" : "Sem senha"}</dd>
                  <dt className="text-muted">Destino</dt>
                  <dd className="min-w-0 truncate" title={s.destination}>
                    {s.destination}
                  </dd>
                  {link?.healthCheckedAt && (
                    <>
                      <dt className="text-muted">Saúde conferida</dt>
                      <dd>{new Date(link.healthCheckedAt).toLocaleString("pt-BR")}</dd>
                    </>
                  )}
                </dl>
              ),
            },
          ]}
        />
      </div>
      {link?.healthStatus === "quebrado" && (
        <p
          className="flex items-center gap-2 rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger"
          role="alert"
        >
          <IconHeartCheck size={16} aria-hidden /> O destino deste link não respondeu na última
          conferência. Confira o endereço no editor.
        </p>
      )}
    </div>
  );
}

function useLinkDetailDialogs(orgId: string, link: LinkDTO | null) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [aliasOpen, setAliasOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [saveError, setSaveError] = useState<Error | null>(null);
  const { update } = useLinkMutations(orgId);
  const qc = useQueryClient();
  const toast = useToast();

  const onSave = (data: LinkInput) => {
    if (!link) return;
    setSaveError(null);
    update.mutate(
      { id: link.id, ...data },
      {
        onSuccess: () => {
          posthog.capture("link_updated", linkFeatures(data));
          // The mutation refreshes the list and the org's stats, not this page's: destination and title come from linkStats.
          void qc.invalidateQueries({ queryKey: ["linkStats", orgId] });
          setEditorOpen(false);
          toast("Link atualizado");
        },
        onError: (e: Error) => {
          setSaveError(e);
          if (!linkFieldError(e)) toast(e.message, "error");
          setShakeKey((k) => k + 1);
        },
      },
    );
  };

  return {
    saveError,
    editorOpen,
    setEditorOpen,
    qrOpen,
    setQrOpen,
    aliasOpen,
    setAliasOpen,
    deleteOpen,
    setDeleteOpen,
    shakeKey,
    onSave,
    busy: update.isPending,
  };
}

const defaultRange = (maxDays: number) => (maxDays >= 30 ? PRESET_30D : PRESET_7D);

function linkFigures(s: LinkStats) {
  const week =
    s.rangeDays > 7
      ? [{ label: "Últimos 7 dias", value: formatNumber(s.clicks7d), delta: s.clicks7dDelta }]
      : [];
  return [
    { label: "Cliques", value: formatNumber(s.totalClicks), delta: s.totalClicksDelta },
    ...week,
    { label: "Países", value: formatNumber(s.countryCount) },
    {
      label: "Fonte principal",
      value: s.referrers[0] ? sourceLabel(s.referrers[0].key) : "Ainda nenhum",
    },
  ];
}

export function LinkDetailPage() {
  const { slug } = useParams({ strict: false });
  const [searchParams] = useSearchParams();
  const domain = searchParams.get("domain");
  useEffect(() => {
    if (slug) setMorphLink(morphKey({ slug, domain }));
  }, [slug, domain]);
  const navigate = useNavigate();
  const { org, orgId, currentUser, canWrite, limits, activeDomains, defaultDomainId, orgQr } =
    useOrgLimits();
  const [picked, setPicked] = useState<RangePreset | null>(null);
  const range = picked ?? defaultRange(limits.analyticsDays);
  const stats = useLinkInsightStats(orgId, slug ?? null, domain, range.days);
  const link = useLinkRow(orgId, stats.data);
  const dialogs = useLinkDetailDialogs(orgId, link);

  if (currentUser.isLoading) return <LinkDetailSkeleton />;
  if (!org) return <NoOrgState />;
  if (stats.isLoading) return <LinkDetailSkeleton />;
  if (!stats.data)
    return (
      <p className="py-8 text-center text-sm text-danger">
        Não foi possível carregar as estatísticas do link.
      </p>
    );
  const s = stats.data;

  return (
    <div>
      <LinkDetailHeader
        s={s}
        orgId={orgId}
        link={link}
        canWrite={canWrite}
        orgQr={orgQr}
        range={range}
        maxDays={limits.analyticsDays}
        onRangeChange={setPicked}
        onEdit={() => dialogs.setEditorOpen(true)}
        onQr={() => dialogs.setQrOpen(true)}
        onAlias={() => dialogs.setAliasOpen(true)}
        onDelete={() => dialogs.setDeleteOpen(true)}
      />

      <div
        aria-busy={stats.isPlaceholderData}
        className={cn(
          "flex min-w-0 flex-col gap-6 transition-opacity duration-200 ease-out",
          stats.isPlaceholderData && "opacity-60",
        )}
      >
        <StatsChart figures={linkFigures(s)}>
          <div key={s.rangeDays} className="chart-in">
            <AreaChart data={s.series} tickFormat={dayTick} />
          </div>
        </StatsChart>
        <LinkPanels s={s} link={link} />
      </div>

      {link && (
        <>
          <LinkEditor
            open={dialogs.editorOpen}
            onOpenChange={dialogs.setEditorOpen}
            editingLink={link}
            busy={dialogs.busy}
            onSave={dialogs.onSave}
            activeDomains={activeDomains}
            defaultDomainId={defaultDomainId}
            domainsAllowed={limits.domains > 0}
            qrCustomEnabled={limits.qrCustom}
            orgQr={orgQr}
            shakeKey={dialogs.shakeKey}
            saveError={dialogs.saveError}
          />
          <LinkPreviewDialog
            title={`QR · /${link.slug}`}
            link={dialogs.qrOpen ? link : null}
            onClose={() => dialogs.setQrOpen(false)}
            orgQr={orgQr}
          />
          <CreateAliasDialog
            orgId={orgId}
            link={dialogs.aliasOpen ? link : null}
            onClose={() => dialogs.setAliasOpen(false)}
          />
          <DeleteLinkDialog
            orgId={orgId}
            links={dialogs.deleteOpen ? [link] : null}
            onClose={() => dialogs.setDeleteOpen(false)}
            onDeleted={() => void navigate({ to: "/links" })}
          />
        </>
      )}
    </div>
  );
}
