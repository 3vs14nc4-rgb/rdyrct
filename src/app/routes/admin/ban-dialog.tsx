import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { withErrorToast } from "../../lib/mutation-toast";
import { Button } from "../../ui/button";
import { Dialog } from "../../ui/dialog";
import { Field, Input } from "../../ui/field";
import { Skeleton } from "../../ui/skeleton";
import { BusyContent } from "../../ui/spinner";
import { useToast } from "../../ui/toast";
import { cn } from "../../ui/cn";

interface BanResult {
  orgsDisabled: number;
  hostsBlocked: number;
  hostsFailed: boolean;
  subscriptionEnded: boolean;
}

/** Blocking a host is opt-in, per host: scam kits live on throwaway addresses, and a blocked host is refused for every customer. */
export function BanDialog({
  user,
  onClose,
}: {
  user: { id: string; name: string } | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!user} onOpenChange={(open) => !open && onClose()} title="Banir usuário">
      {user && <BanForm key={user.id} user={user} onClose={onClose} />}
    </Dialog>
  );
}

function BanForm({ user, onClose }: { user: { id: string; name: string }; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const reasonRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const hosts = useQuery({
    queryKey: ["admin", "user-hosts", user.id],
    queryFn: () => api<{ host: string; blockable: boolean }[]>(`/admin/users/${user.id}/hosts`),
  });

  const ban = useMutation({
    mutationFn: () =>
      api<BanResult>(`/admin/users/${user.id}`, {
        method: "PATCH",
        body: { banned: true, reason: reason.trim(), blockHosts: [...picked] },
      }),
    onSuccess: async (done) => {
      await qc.invalidateQueries({ queryKey: ["admin"] });
      toast(
        [`${user.name} foi banido.`, orgsLine(done.orgsDisabled), hostsLine(done.hostsBlocked)]
          .filter(Boolean)
          .join(" "),
      );
      if (!done.subscriptionEnded)
        toast("A Polar não cancelou a assinatura dele. Cancele na Polar.", "error");
      if (done.hostsFailed)
        toast(
          "Os hosts não foram bloqueados. Adicione-os na página da lista de bloqueio.",
          "error",
        );
      onClose();
    },
    onError: withErrorToast(toast),
  });

  const toggle = (host: string, on: boolean) =>
    setPicked((set) => {
      const next = new Set(set);
      if (on) next.add(host);
      else next.delete(host);
      return next;
    });

  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!reason.trim()) {
          setMissing(true);
          reasonRef.current?.focus();
          return;
        }
        ban.mutate();
      }}
    >
      <p className="text-sm text-pretty">
        Banir <span className="font-semibold">{user.name}</span>? Ele é desconectado agora e não
        consegue entrar de novo.
      </p>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-pretty text-muted">
        <li>Todo link nas organizações dele mostra uma página dizendo que está desativado.</li>
        <li>
          Essas organizações são excluídas em 90 dias, com os links e cliques delas. Desbanir antes
          disso as traz de volta.
        </li>
        <li>Uma assinatura paga é cancelada.</li>
      </ul>
      <Field
        label="Motivo"
        hint="Vai para o registro de auditoria."
        error={missing ? "Obrigatório" : undefined}
      >
        <Input
          ref={reasonRef}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            if (event.target.value.trim()) setMissing(false);
          }}
          placeholder="Páginas de phishing se passando pelo PhonePe"
          autoFocus
        />
      </Field>
      <HostPicker hosts={hosts.data} loading={hosts.isPending} picked={picked} onToggle={toggle} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" disabled={ban.isPending}>
          <BusyContent busy={ban.isPending}>Banir usuário</BusyContent>
        </Button>
      </div>
    </form>
  );
}

function HostPicker({
  hosts,
  loading,
  picked,
  onToggle,
}: {
  hosts: { host: string; blockable: boolean }[] | undefined;
  loading: boolean;
  picked: ReadonlySet<string>;
  onToggle: (host: string, on: boolean) => void;
}) {
  if (loading)
    return (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-4 w-56" />
      </div>
    );
  if (!hosts || hosts.length === 0) return null;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-xs text-muted">
        Também bloquear para todos (só se o site for voltar)
      </legend>
      <div className="flex max-h-48 flex-col overflow-y-auto rounded-lg bg-surface-2 px-3 py-1">
        {hosts.map(({ host, blockable }) => (
          <label
            key={host}
            className={cn(
              "flex min-h-9 items-center gap-2.5 py-1.5 text-sm [&+&]:shadow-[inset_0_1px_0_var(--border)]",
              blockable ? "cursor-pointer" : "text-muted",
            )}
          >
            <input
              type="checkbox"
              disabled={!blockable}
              checked={picked.has(host)}
              onChange={(event) => onToggle(host, event.target.checked)}
              className="size-4 shrink-0 cursor-pointer accent-accent disabled:cursor-default"
            />
            <span className="min-w-0 font-mono break-words">{breakAtDots(host)}</span>
            {!blockable && (
              <span className="ml-auto shrink-0 text-xs text-muted">Nunca bloqueado</span>
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const orgsLine = (n: number) =>
  n === 1 ? "1 organização desativada." : `${n} organizações desativadas.`;
const hostsLine = (n: number) =>
  n === 0 ? "" : n === 1 ? "1 host bloqueado." : `${n} hosts bloqueados.`;

const breakAtDots = (host: string) =>
  host.split(".").flatMap((part, i) => (i === 0 ? [part] : [<wbr key={i} />, `.${part}`]));
