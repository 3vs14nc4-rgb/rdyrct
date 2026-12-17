import { useRef, useState } from "react";
import { OverflowTip } from "../ui/overflow-tip";
import { TabUnderline } from "../ui/tab-underline";
import { errorMessage } from "@/app/lib/error-message";
import { useCurrentOrg } from "../lib/current-org";
import { useSearchParams } from "../lib/router-search";
import type { QueryClient } from "@tanstack/react-query";
import { settle, type PageContext } from "../lib/route-preload";
import {
  apiKeysQuery,
  connectedAppsQuery,
  useApiKeys,
  useApiKeyMutations,
  useCurrentUser,
} from "../lib/hooks";
import type { ApiKeyDTO } from "@/shared/types";
import { Button, IconButton } from "../ui/button";
import { Table, Th, Td, EmptyState, PageHeader } from "../ui/misc";
import { ListPager, usePaged } from "../ui/pagination";
import { TableSkeleton } from "../ui/skeleton";
import { useToast } from "../ui/toast";
import { ConfirmDialog } from "../ui/confirm-dialog";
import { relativeDate, shortDate } from "../lib/dates";
import { ExternalLink, Plus, Trash2 } from "../ui/icons";
import { ELILINK_SITE } from "@/shared/site";
import { cn } from "../ui/cn";
import { McpTab } from "../components/mcp-tab";
import { IconBook, IconKey, IconPlugConnected } from "@tabler/icons-react";
import { CreateApiKeyDialog } from "../components/create-api-key-dialog";
import { NoOrgState } from "../components/no-org";
import { ApiKeysSkeleton } from "../components/skeletons";
import { StableLabel } from "../ui/stable-label";

type ApiKeyRowData = ApiKeyDTO & { createdByName?: string | null };

function createdLabel(key: ApiKeyRowData): string {
  const date = shortDate(key.createdAt);
  const first = key.createdByName?.trim().split(/\s+/)[0];
  return first ? `${date} por ${first}` : date;
}

function ApiKeyRow({ apiKey, onRevoke }: { apiKey: ApiKeyRowData; onRevoke: () => void }) {
  return (
    <tr className="group/row">
      <OverflowTip content={apiKey.name}>
        <Td className="truncate text-sm font-semibold">{apiKey.name}</Td>
      </OverflowTip>
      <Td className="hidden truncate font-mono text-xs text-muted sm:table-cell">
        {apiKey.keyPrefix}…
      </Td>
      <Td className="tnum hidden text-sm whitespace-nowrap text-muted md:table-cell">
        {createdLabel(apiKey)}
      </Td>
      <Td
        className={cn(
          "tnum text-sm whitespace-nowrap",
          apiKey.lastUsedAt ? "text-muted" : "text-placeholder",
        )}
      >
        {apiKey.lastUsedAt ? relativeDate(apiKey.lastUsedAt) : "Nunca"}
      </Td>
      <Td className="py-1.5">
        <div className="flex justify-end transition-opacity duration-150 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/row:opacity-100 [@media(hover:hover)]:focus-within:opacity-100">
          <IconButton label={`Revogar ${apiKey.name}`} danger onClick={onRevoke}>
            <Trash2 size={15} />
          </IconButton>
        </div>
      </Td>
    </tr>
  );
}

function ApiKeysTable({
  keys,
  loading,
  onRevoke,
}: {
  keys: ApiKeyDTO[] | undefined;
  loading: boolean;
  onRevoke: (key: ApiKeyDTO) => void;
}) {
  const paged = usePaged(keys ?? [], 10);
  if (loading) return <TableSkeleton rows={3} testId="api-keys-rows-skeleton" />;
  if (!keys || keys.length === 0)
    return (
      <EmptyState
        title="Ainda sem chaves de API"
        hint="Crie uma para chamar a API ou conectar um cliente MCP."
      />
    );
  return (
    <>
      <Table fixed>
        <thead>
          <tr>
            <Th>Nome</Th>
            <Th className="hidden sm:table-cell sm:w-56">Chave</Th>
            <Th className="hidden md:table-cell md:w-52">Criada em</Th>
            <Th className="w-32">Último uso</Th>
            <Th className="w-14">
              <span className="sr-only">Ações</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {paged.slice.map((k) => (
            <ApiKeyRow key={k.id} apiKey={k} onRevoke={() => onRevoke(k)} />
          ))}
        </tbody>
      </Table>
      <ListPager
        page={paged.page}
        pageSize={paged.pageSize}
        rows={paged.slice.length}
        total={paged.total}
        onPage={paged.setPage}
        className="rounded-xl bg-surface smooth-shadow-ring-xs"
      />
      <p className="text-xs text-pretty text-muted">
        Uma chave age como você, em toda organização da qual você é dono ou membro. Você vê a chave
        completa uma vez, ao criá-la.
      </p>
    </>
  );
}

function useApiKeysSection(orgId: string) {
  const toast = useToast();
  const mutations = useApiKeyMutations(orgId);
  const [createOpen, setCreateOpen] = useState(false);
  const [justCreated, setJustCreated] = useState<ApiKeyDTO | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<ApiKeyDTO | null>(null);

  const create = async (name: string) => {
    try {
      setJustCreated(await mutations.create.mutateAsync(name));
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  const revoke = async () => {
    if (!revokeTarget) return;
    try {
      await mutations.revoke.mutateAsync(revokeTarget.id);
      toast("Chave revogada");
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setRevokeTarget(null);
    }
  };

  return {
    createOpen,
    // The shown-once key is cleared on the next open, not on close, so the dialog does not swap back to the form while it animates out.
    openCreate: () => {
      setJustCreated(null);
      setCreateOpen(true);
    },
    setCreateOpen,
    justCreated,
    revokeTarget,
    setRevokeTarget,
    create,
    revoke,
    creating: mutations.create.isPending,
    revoking: mutations.revoke.isPending,
  };
}

type ApiKeysState = ReturnType<typeof useApiKeysSection>;

function ApiKeysSection({ orgId, section }: { orgId: string; section: ApiKeysState }) {
  const keys = useApiKeys(orgId, true);
  return (
    <div className="flex flex-col gap-3">
      <ApiKeysTable keys={keys.data} loading={keys.isLoading} onRevoke={section.setRevokeTarget} />

      <CreateApiKeyDialog
        open={section.createOpen}
        onOpenChange={section.setCreateOpen}
        justCreated={section.justCreated}
        onCreate={(name) => void section.create(name)}
        creating={section.creating}
      />

      <ConfirmDialog
        title="Revogar chave de API"
        open={!!section.revokeTarget}
        onClose={() => section.setRevokeTarget(null)}
        onConfirm={section.revoke}
        confirmLabel="Revogar chave"
        danger
        pending={section.revoking}
      >
        <p className="text-sm">
          Tudo que usa <strong>{section.revokeTarget?.name}</strong> para de funcionar
          imediatamente.
        </p>
      </ConfirmDialog>
    </div>
  );
}

/** API keys stay owner-only: minting a standing credential is the same trust as changing who has one (api-keys.ts). */
type ApiTab = "keys" | "mcp";
const TABS: { id: ApiTab; label: string; icon: typeof IconKey }[] = [
  { id: "keys", label: "Chaves de API", icon: IconKey },
  { id: "mcp", label: "MCP", icon: IconPlugConnected },
];

const DOCS_URL = ELILINK_SITE ? "/docs" : "https://links.primire.com.br/docs";

const tabFrom = (params: URLSearchParams): ApiTab => (params.get("tab") === "mcp" ? "mcp" : "keys");

function useApiTab(): [ApiTab, (tab: ApiTab) => void] {
  const [params, setParams] = useSearchParams();
  const tab = tabFrom(params);
  const setTab = (next: ApiTab) => {
    const nextParams = new URLSearchParams(params);
    if (next === "keys") nextParams.delete("tab");
    else nextParams.set("tab", next);
    setParams(nextParams, { replace: true });
  };
  return [tab, setTab];
}

function ApiTabBar({ active, onChange }: { active: ApiTab; onChange: (tab: ApiTab) => void }) {
  const bar = useRef<HTMLElement>(null);
  return (
    <nav
      ref={bar}
      aria-label="Seções da API"
      className="relative mb-5 flex gap-4 overflow-x-auto shadow-[inset_0_-1px_0_var(--border)]"
    >
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          aria-current={active === tab.id ? "page" : undefined}
          onClick={() => onChange(tab.id)}
          className={cn(
            "inline-flex cursor-pointer items-center gap-1.5 pb-2.5 text-sm whitespace-nowrap outline-none focus-visible:text-text focus-visible:underline",
            active === tab.id
              ? "font-semibold text-text"
              : "text-muted [@media(hover:hover)]:hover:text-text",
          )}
        >
          <tab.icon size={15} aria-hidden />
          <StableLabel>{tab.label}</StableLabel>
        </button>
      ))}
      <a
        href={DOCS_URL}
        target="_blank"
        rel="noreferrer"
        className="inline-flex cursor-pointer items-center gap-1 pb-2.5 text-sm whitespace-nowrap text-muted outline-none focus-visible:text-text focus-visible:underline [@media(hover:hover)]:hover:text-text"
      >
        <IconBook size={15} aria-hidden />
        Documentação
        <ExternalLink size={13} aria-hidden />
        <span className="sr-only">(abre em uma nova aba)</span>
      </a>
      <TabUnderline bar={bar} />
    </nav>
  );
}

function OwnerOnlyNotice() {
  return (
    <p className="text-sm text-muted">
      Só o dono desta organização pode criar ou revogar chaves de API.
    </p>
  );
}

function ApiView({ orgId, isOwner }: { orgId: string; isOwner: boolean }) {
  const [tab, setTab] = useApiTab();
  const section = useApiKeysSection(orgId);
  const showNewKey = tab === "keys" && isOwner;

  return (
    <div>
      <PageHeader
        title="API"
        help="Chame a API ou conecte um assistente de IA. A chave age como você: guarde como senha."
        action={
          showNewKey ? (
            <Button variant="primary" onClick={section.openCreate}>
              <Plus size={15} aria-hidden /> Criar chave
            </Button>
          ) : undefined
        }
      />
      <ApiTabBar active={tab} onChange={setTab} />
      {tab === "mcp" ? (
        <McpTab />
      ) : isOwner ? (
        <ApiKeysSection orgId={orgId} section={section} />
      ) : (
        <OwnerOnlyNotice />
      )}
    </div>
  );
}

export function preload(qc: QueryClient, orgId: string, { org, searchStr }: PageContext) {
  if (tabFrom(new URLSearchParams(searchStr)) === "mcp")
    return settle([qc.ensureQueryData(connectedAppsQuery())]);
  return org.role === "owner"
    ? settle([qc.ensureQueryData(apiKeysQuery(orgId))])
    : Promise.resolve();
}

export function ApiKeysPage() {
  const { org } = useCurrentOrg();
  const currentUser = useCurrentUser();

  // The cached shell may know the org before /user confirms role and plan: do not offer a stale create control.
  if (currentUser.isLoading) return <ApiKeysSkeleton />;
  if (!org) return <NoOrgState />;
  return <ApiView orgId={org.id} isOwner={org.role === "owner"} />;
}
