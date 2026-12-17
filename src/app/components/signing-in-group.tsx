import { useRef, useState, type FormEvent } from "react";
import { errorMessage } from "@/app/lib/error-message";
import { Button } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { Field, Input } from "../ui/field";
import { SettingsGroup, SettingsRow } from "../ui/settings-rows";
import { Skeleton } from "../ui/skeleton";
import { BusyContent } from "../ui/spinner";
import { Switch } from "../ui/switch";
import { useToast } from "../ui/toast";
import { useConfig } from "../lib/hooks";
import { relativeDate } from "../lib/dates";
import {
  connectGoogle,
  deviceName,
  useChangePassword,
  useDisconnectGoogle,
  useLinkedAccounts,
  useOtherSessions,
  useSignOutOtherSessions,
  type LinkedAccount,
  type SessionRow,
} from "../lib/account-security";

export function SigningInGroup() {
  const accounts = useLinkedAccounts();
  const google = useConfig().data?.googleEnabled ?? false;
  const list = accounts.data ?? [];
  const hasPassword = list.some((a) => a.providerId === "credential");
  const googleAccount = list.find((a) => a.providerId === "google");
  return (
    <SettingsGroup title="Entrada">
      {accounts.isPending ? (
        <RowSkeleton label="Senha" />
      ) : (
        <PasswordRow hasPassword={hasPassword} />
      )}
      {/* A Google account linked before Google was switched off still shows, so it can be disconnected. */}
      {(google || googleAccount) &&
        (accounts.isPending ? (
          <RowSkeleton label="Google" />
        ) : (
          <GoogleRow account={googleAccount} onlyWayIn={!hasPassword} canConnect={google} />
        ))}
      <OtherDevicesRow />
    </SettingsGroup>
  );
}

function RowSkeleton({ label }: { label: string }) {
  return (
    <SettingsRow label={label}>
      <Skeleton className="h-8 w-36" />
    </SettingsRow>
  );
}

function PasswordRow({ hasPassword }: { hasPassword: boolean }) {
  const [open, setOpen] = useState(false);
  if (!hasPassword)
    return (
      <SettingsRow label="Senha" hint="Nenhuma definida. Você entra com o Google.">
        <span className="text-sm text-muted">Não definido</span>
      </SettingsRow>
    );
  return (
    <SettingsRow label="Senha">
      <Button size="sm" onClick={() => setOpen(true)}>
        Trocar senha
      </Button>
      <ChangePasswordDialog open={open} onOpenChange={setOpen} />
    </SettingsRow>
  );
}

function GoogleRow({
  account,
  onlyWayIn,
  canConnect,
}: {
  account: LinkedAccount | undefined;
  onlyWayIn: boolean;
  canConnect: boolean;
}) {
  const toast = useToast();
  const disconnect = useDisconnectGoogle();
  const [connecting, setConnecting] = useState(false);
  if (!account)
    return (
      <SettingsRow label="Google" hint="Entre também com sua conta Google.">
        {canConnect && (
          <Button
            size="sm"
            disabled={connecting}
            onClick={async () => {
              setConnecting(true);
              try {
                await connectGoogle();
              } catch (e) {
                setConnecting(false);
                toast(errorMessage(e), "error");
              }
            }}
          >
            <BusyContent busy={connecting}>Conectar</BusyContent>
          </Button>
        )}
      </SettingsRow>
    );
  return (
    <SettingsRow
      label="Google"
      hint={
        onlyWayIn
          ? "É seu único jeito de entrar, então fica até você definir uma senha."
          : undefined
      }
    >
      <span data-testid="google-account" className="min-w-0 truncate text-sm text-muted">
        {account.email || "Conectado"}
      </span>
      {!onlyWayIn && (
        <Button
          variant="ghost"
          size="sm"
          disabled={disconnect.isPending}
          onClick={() =>
            disconnect.mutate(account.id, {
              onSuccess: () => toast("Google desconectado"),
              onError: (e) => toast(errorMessage(e), "error"),
            })
          }
        >
          <BusyContent busy={disconnect.isPending}>Desconectar</BusyContent>
        </Button>
      )}
    </SettingsRow>
  );
}

function sessionsHint(sessions: SessionRow[]): string {
  if (sessions.length === 0) return "Nenhum. Só este navegador está conectado.";
  const [newest] = sessions;
  const line = `${deviceName(newest.userAgent)}, ${relativeDate(newest.updatedAt)}`;
  return sessions.length === 1 ? line : `${line}, e mais ${sessions.length - 1}`;
}

function OtherDevicesRow() {
  const toast = useToast();
  const sessions = useOtherSessions();
  const signOut = useSignOutOtherSessions();
  const list = sessions.data ?? [];
  return (
    <SettingsRow
      label="Outros aparelhos"
      hint={
        sessions.isPending ? (
          <span
            aria-hidden
            className="inline-block h-3 w-40 animate-pulse rounded-md bg-surface-2"
          />
        ) : (
          sessionsHint(list)
        )
      }
    >
      {list.length > 0 && (
        <Button
          size="sm"
          disabled={signOut.isPending}
          onClick={() =>
            signOut.mutate(undefined, {
              onSuccess: () =>
                toast(list.length === 1 ? "Saiu do outro aparelho" : "Saiu dos outros"),
              onError: (e) => toast(errorMessage(e), "error"),
            })
          }
        >
          <BusyContent busy={signOut.isPending}>Sair</BusyContent>
        </Button>
      )}
    </SettingsRow>
  );
}

type PasswordErrors = { current?: string; next?: string };

function ChangePasswordDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const toast = useToast();
  const change = useChangePassword();
  const currentRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [signOutOthers, setSignOutOthers] = useState(true);
  const [errors, setErrors] = useState<PasswordErrors>({});

  const close = (value: boolean) => {
    onOpenChange(value);
    if (!value) {
      setCurrent("");
      setNext("");
      setErrors({});
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (change.isPending) return;
    const found: PasswordErrors = {
      current: current ? undefined : "Obrigatório",
      next: !next ? "Obrigatório" : next.length < 8 ? "Pelo menos 8 caracteres" : undefined,
    };
    setErrors(found);
    if (found.current) return currentRef.current?.focus();
    if (found.next) return nextRef.current?.focus();
    change.mutate(
      { currentPassword: current, newPassword: next, revokeOtherSessions: signOutOthers },
      {
        onSuccess: () => {
          toast("Senha trocada");
          close(false);
        },
        onError: (err) => {
          // BetterAuth says "Invalid password" for a wrong current one.
          if (/invalid password/i.test(err.message)) {
            setErrors({ current: "Não é sua senha atual" });
            currentRef.current?.focus();
            return;
          }
          toast(errorMessage(err), "error");
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={close} title="Trocar senha" size="sm">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Senha atual" error={errors.current}>
          <Input
            ref={currentRef}
            type="password"
            autoComplete="current-password"
            // oxlint-disable-next-line jsx-a11y/no-autofocus -- the dialog exists to fill this in.
            autoFocus
            value={current}
            onChange={(e) => {
              setCurrent(e.target.value);
              setErrors((x) => ({ ...x, current: undefined }));
            }}
          />
        </Field>
        <Field label="Senha nova" error={errors.next}>
          <Input
            ref={nextRef}
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(e) => {
              setNext(e.target.value);
              setErrors((x) => ({ ...x, next: undefined }));
            }}
          />
        </Field>
        <div className="flex items-center justify-between gap-4">
          <span className="text-sm">Sair dos outros aparelhos</span>
          <Switch
            label="Sair dos outros aparelhos"
            checked={signOutOthers}
            onCheckedChange={setSignOutOthers}
          />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={() => close(false)}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary">
            <BusyContent busy={change.isPending}>Trocar senha</BusyContent>
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
