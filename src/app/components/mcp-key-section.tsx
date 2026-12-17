import { useState } from "react";
import { IconCopy, IconKey, IconPlus, IconTrash } from "@tabler/icons-react";
import { useCurrentOrg } from "../lib/current-org";
import { useApiKeys, useApiKeyMutations } from "../lib/hooks";
import { errorMessage } from "../lib/error-message";
import { copyToClipboard } from "../lib/clipboard";
import { Button } from "../ui/button";
import { ConfirmDialog } from "../ui/confirm-dialog";
import { Helptip } from "../ui/misc";
import { Skeleton } from "../ui/skeleton";
import { useToast } from "../ui/toast";
import type { ApiKeyDTO } from "@/shared/types";

/** Chave de API pro cliente MCP: gera, revoga e copia a configuração pronta. */
export function McpKeySection() {
  const toast = useToast();
  const { org } = useCurrentOrg();
  const orgId = org?.id ?? "";
  const keys = useApiKeys(orgId, !!orgId);
  const mutations = useApiKeyMutations(orgId);
  const [freshConfig, setFreshConfig] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<ApiKeyDTO | null>(null);

  const mcpUrl = `${window.location.origin}/api/mcp`;

  async function create() {
    try {
      const created = await mutations.create.mutateAsync("MCP");
      if (created.key) {
        setFreshConfig(
          JSON.stringify(
            {
              mcpServers: {
                elilink: {
                  url: mcpUrl,
                  headers: { Authorization: `Bearer ${created.key}` },
                },
              },
            },
            null,
            2,
          ),
        );
      }
      toast("Chave MCP criada — copie a configuração agora, ela não aparece de novo");
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  }

  async function copy(text: string) {
    await copyToClipboard(text, toast, {
      success: "Configuração copiada",
      error: "Não consegui copiar — selecione e copie na mão",
    }).catch(() => {});
  }

  if (!org) return null;

  return (
    <section
      aria-label="Chave pro MCP"
      className="rounded-2xl bg-surface p-4 smooth-shadow-ring-xs sm:p-5"
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold whitespace-nowrap">
        <IconKey size={16} aria-hidden className="shrink-0 text-accent" />
        <span className="truncate">Chave pro MCP</span>
        <Helptip
          text="Pra cliente MCP sem OAuth: gere a chave, copie a configuração pronta e cole no cliente. A chave age como você, com seu papel na organização."
          label="Ajuda: Chave pro MCP"
        />
      </h3>
      <p className="mt-1 truncate text-xs text-muted">
        Servidor: <span className="font-mono">{mcpUrl}</span>
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => void create()} disabled={mutations.create.isPending}>
          <IconPlus size={14} aria-hidden /> Gerar chave MCP
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            void copy(JSON.stringify({ mcpServers: { elilink: { url: mcpUrl } } }, null, 2))
          }
        >
          <IconCopy size={14} aria-hidden /> Copiar configuração (OAuth)
        </Button>
      </div>

      {freshConfig && (
        <div className="mt-3">
          <pre className="max-h-48 overflow-auto rounded-lg bg-surface-2 p-3 font-mono text-xs whitespace-pre-wrap break-all">
            {freshConfig}
          </pre>
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => void copy(freshConfig)}
          >
            <IconCopy size={14} aria-hidden /> Copiar configuração com a chave
          </Button>
        </div>
      )}

      {keys.isLoading ? (
        <Skeleton className="mt-3 h-10 w-full rounded-lg" />
      ) : (keys.data ?? []).length > 0 ? (
        <ul className="mt-3 flex flex-col divide-y divide-border/60">
          {(keys.data ?? []).map((k) => (
            <li key={k.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1 truncate text-sm">
                {k.name} <span className="font-mono text-xs text-muted">{k.keyPrefix}…</span>
              </span>
              <Button variant="ghost" size="sm" onClick={() => setRevokeTarget(k)}>
                <IconTrash size={14} aria-hidden /> Revogar
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-xs text-muted">Nenhuma chave ainda.</p>
      )}

      <ConfirmDialog
        title="Revogar chave"
        open={!!revokeTarget}
        onClose={() => setRevokeTarget(null)}
        onConfirm={async () => {
          if (!revokeTarget) return;
          try {
            await mutations.revoke.mutateAsync(revokeTarget.id);
            toast("Chave revogada");
          } catch (e) {
            toast(errorMessage(e), "error");
          } finally {
            setRevokeTarget(null);
          }
        }}
        confirmLabel="Revogar chave"
        danger
        pending={mutations.revoke.isPending}
      >
        <p className="text-sm">
          Quem usa <strong>{revokeTarget?.name}</strong> perde o acesso na hora.
        </p>
      </ConfirmDialog>
    </section>
  );
}
