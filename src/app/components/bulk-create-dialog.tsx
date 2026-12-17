import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { IconLinkPlus } from "@tabler/icons-react";
import { Dialog } from "../ui/dialog";
import { Button } from "../ui/button";
import { BusyContent } from "../ui/spinner";
import { api } from "../lib/api";
import { useToast } from "../ui/toast";
import type { LinkDTO } from "@/shared/types";
import { parseBulkLines } from "../lib/bulk-lines";

export function BulkCreateDialog({
  orgId,
  open,
  onOpenChange,
}: {
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    created: LinkDTO[];
    failed: { destination: string; reason: string }[];
  } | null>(null);
  const toast = useToast();
  const qc = useQueryClient();
  const items = parseBulkLines(text);

  const submit = async () => {
    setBusy(true);
    try {
      const res = await api<{
        created: LinkDTO[];
        failed: { destination: string; reason: string }[];
      }>(`/orgs/${orgId}/links/bulk`, { method: "POST", body: { items } });
      setResult(res);
      void qc.invalidateQueries({ queryKey: ["links", orgId] });
      toast(res.created.length === 1 ? "1 link criado" : `${res.created.length} links criados`);
    } catch {
      toast("Não deu para criar em lote. Tente de novo.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setResult(null);
      }}
      title="Criar links em lote"
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted">
          Cole um destino por linha. Para escolher o final, escreva{" "}
          <span className="font-mono">final https://destino.com</span>. Até 100 por vez.
        </p>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          placeholder={"https://wa.me/5527999999999\npromo https://loja.com/promocao"}
          aria-label="Lista de destinos"
          className="w-full rounded-xl border border-border bg-surface px-3 py-2 font-mono text-sm outline-none focus:border-accent"
        />
        {result && (
          <div className="rounded-xl bg-surface-2 p-3 text-sm">
            <p className="font-semibold">
              {result.created.length} criado(s)
              {result.failed.length > 0 && ` · ${result.failed.length} falhou(aram)`}
            </p>
            <ul className="mt-1 max-h-32 overflow-y-auto text-muted">
              {result.created.map((link) => (
                <li key={link.id} className="truncate font-mono text-xs">
                  /{link.slug} → {link.destination}
                </li>
              ))}
              {result.failed.map((f, i) => (
                <li key={i} className="truncate text-xs text-danger">
                  {f.destination}: {f.reason}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          <Button
            variant="primary"
            disabled={busy || items.length === 0}
            onClick={() => void submit()}
          >
            <BusyContent busy={busy}>
              <IconLinkPlus size={15} aria-hidden /> Criar {items.length || ""} link(s)
            </BusyContent>
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
