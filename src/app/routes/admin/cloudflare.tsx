import { queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import {
  IconCloud,
  IconDatabase,
  IconGlobe,
  IconListCheck,
  IconRefresh,
  IconServer,
} from "@tabler/icons-react";
import { api } from "../../lib/api";
import { settle } from "../../lib/route-preload";
import { Button } from "../../ui/button";
import { Helptip, LoadError } from "../../ui/misc";
import { Skeleton } from "../../ui/skeleton";
import { SectionHeading, StateLabel } from "./admin-kit";
import { formatNumber } from "@/shared/format";
import { lookup } from "@/shared/lookup";

interface CloudflareStatus {
  host: string;
  version: string;
  bindings: { nome: string; ok: boolean; detalhe: string }[];
  tokenConfigured: boolean;
  zoneConfigured: boolean;
  zone: { name: string; status: string; plan: string } | null;
  dns: { type: string; name: string; content: string; proxied: boolean }[];
  analytics: { requests24h: number; bandwidth24h: number } | null;
  analyticsMotivo: string | null;
  apiMotivo: string | null;
  domains: { hostname: string; status: string; org: string }[];
  lacolmeia: { hostname: string; status: string; steps: string[] };
  freeLimits: string;
}

const STATUS_PT = {
  active: "ativo",
  pending: "pendente",
  initializing: "iniciando",
  moved: "movido",
  deleted: "apagado",
  deactivated: "desativado",
} as const;
const statusPt = (s: string) => lookup(STATUS_PT, s) ?? s;
const formatBytes = (n: number) =>
  n >= 1e9
    ? `${formatNumber(n / 1e9)} GB`
    : n >= 1e6
      ? `${formatNumber(n / 1e6)} MB`
      : `${formatNumber(n / 1e3)} KB`;

const statusQuery = queryOptions<CloudflareStatus>({
  queryKey: ["admin", "cloudflare"],
  queryFn: () => api("/admin/cloudflare"),
});

export const preload = (qc: QueryClient) => settle([qc.ensureQueryData(statusQuery)]);

function Card({
  icon: Icon,
  title,
  helptip,
  children,
}: {
  icon: typeof IconCloud;
  title: string;
  helptip: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-surface p-4 smooth-shadow-ring-xs sm:p-5">
      <h3 className="flex items-center gap-2 text-sm font-semibold whitespace-nowrap">
        <Icon size={16} aria-hidden className="shrink-0 text-accent" />
        <span className="truncate">{title}</span>
        <Helptip text={helptip} label={`Ajuda: ${title}`} />
      </h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function AdminCloudflarePage() {
  const { data, isPending, isError, refetch, isFetching } = useQuery(statusQuery);

  return (
    <div>
      <SectionHeading>Cloudflare</SectionHeading>
      <div className="flex flex-col gap-4" aria-busy={isPending || isFetching}>
        <div className="flex items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2 text-sm whitespace-nowrap">
            <IconCloud size={16} aria-hidden className="shrink-0 text-accent" />
            <span className="truncate font-semibold">Integração Cloudflare</span>
            {data && (
              <span className="text-muted">
                EliLink {data.version} · {data.host}
              </span>
            )}
          </p>
          <Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching}>
            <IconRefresh size={14} aria-hidden /> Atualizar
          </Button>
        </div>

        {isPending && (
          <div
            className="grid gap-4 sm:grid-cols-2"
            role="status"
            aria-label="Carregando Cloudflare"
          >
            <Skeleton className="h-44 rounded-2xl" />
            <Skeleton className="h-44 rounded-2xl" />
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-36 rounded-2xl" />
          </div>
        )}
        {isError && (
          <LoadError
            title="Não carregou a Cloudflare"
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
        )}

        {data && (
          <>
            {data.apiMotivo && (
              <p className="rounded-lg bg-surface-2 p-3 text-xs text-muted">{data.apiMotivo}</p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Card
                icon={IconServer}
                title="Serviços"
                helptip="Worker, banco, KV, filas e limites que rodam o EliLink."
              >
                <ul className="flex flex-col divide-y divide-border/60">
                  {data.bindings.map((b) => (
                    <li key={b.nome} className="flex items-center gap-3 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{b.nome}</span>
                        <span className="block truncate text-xs text-muted">{b.detalhe}</span>
                      </span>
                      <StateLabel tone={b.ok ? "ok" : "warn"}>
                        {b.ok ? "ativo" : "desligado"}
                      </StateLabel>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card
                icon={IconGlobe}
                title="Zona e DNS"
                helptip="Domínio na Cloudflare e registros do links. Token fica só no secret do Worker."
              >
                {data.zone ? (
                  <p className="text-sm">
                    <strong>{data.zone.name}</strong> · {statusPt(data.zone.status)} · plano{" "}
                    {data.zone.plan}
                  </p>
                ) : (
                  <p className="text-sm text-muted">Zona não lida — veja o aviso acima.</p>
                )}
                {data.dns.length > 0 ? (
                  <ul className="mt-2 flex flex-col divide-y divide-border/60">
                    {data.dns.map((r) => (
                      <li
                        key={`${r.type}-${r.name}`}
                        className="flex items-center gap-2 py-2 text-xs whitespace-nowrap"
                      >
                        <span className="font-semibold">{r.type}</span>
                        <span className="min-w-0 flex-1 truncate">
                          {r.name} → {r.content}
                        </span>
                        <StateLabel tone={r.proxied ? "ok" : "quiet"}>
                          {r.proxied ? "proxy" : "dns"}
                        </StateLabel>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-muted">Nenhum registro do links lido ainda.</p>
                )}
                <p className="mt-3 text-xs text-muted">
                  Token: {data.tokenConfigured ? "configurado no secret" : "não configurado"} ·
                  Zona: {data.zoneConfigured ? "configurada" : "não configurada"}
                </p>
              </Card>

              <Card
                icon={IconDatabase}
                title="Tráfego e domínios"
                helptip="Pedidos na zona nas últimas 24h quando a API permite, e domínios das organizações."
              >
                {data.analytics ? (
                  <p className="text-sm">
                    <strong>{formatNumber(data.analytics.requests24h)}</strong> pedidos ·{" "}
                    {formatBytes(data.analytics.bandwidth24h)} em 24h
                  </p>
                ) : (
                  <p className="text-xs text-muted">{data.analyticsMotivo}</p>
                )}
                {data.domains.length > 0 ? (
                  <ul className="mt-2 flex flex-col divide-y divide-border/60">
                    {data.domains.map((d) => (
                      <li
                        key={d.hostname}
                        className="flex items-center gap-2 py-2 text-xs whitespace-nowrap"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {d.hostname} · {d.org}
                        </span>
                        <StateLabel tone={d.status === "active" ? "ok" : "warn"}>
                          {statusPt(d.status)}
                        </StateLabel>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-muted">Nenhum domínio próprio cadastrado.</p>
                )}
              </Card>

              <Card
                icon={IconListCheck}
                title={data.lacolmeia.hostname}
                helptip="Passo a passo pra ativar quando lacolmeia.com.br entrar na Cloudflare."
              >
                <p className="text-sm">
                  Estado: <strong>{statusPt(data.lacolmeia.status)}</strong>
                </p>
                <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5 text-xs text-muted">
                  {data.lacolmeia.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
                <p className="mt-3 text-xs text-muted">{data.freeLimits}</p>
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
