import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { authClient } from "../lib/auth-client";
import { useToast } from "../ui/toast";
import { Button } from "../ui/button";
import { Field, Input } from "../ui/field";
import { BusyContent } from "../ui/spinner";
import { AuthHeading, AuthPanel } from "./auth-panel";

/**
 * Senha temporária (primeiro acesso do admin ou reset feito pelo admin):
 * o app inteiro fica atrás desta tela até a troca. O servidor também
 * recusa a API (403 MUST_CHANGE_PASSWORD), então não é só visual.
 */
export function MustChangePassword({ email }: { email: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (next.length < 8) return setError("A senha nova precisa de pelo menos 8 caracteres.");
    if (next === current) return setError("A senha nova precisa ser diferente da temporária.");
    if (next !== confirm) return setError("A confirmação não bate com a senha nova.");
    setBusy(true);
    setError(null);
    const { error: err } = await authClient.changePassword({
      currentPassword: current,
      newPassword: next,
      revokeOtherSessions: true,
    });
    setBusy(false);
    if (err) {
      setError(
        err.message?.includes("Invalid password") || err.status === 400
          ? "Senha atual incorreta. Confira a senha temporária."
          : "Não deu para trocar agora. Tente de novo.",
      );
      return;
    }
    toast("Senha trocada. Bem-vindo!");
    await qc.invalidateQueries({ queryKey: ["user"] });
  }

  return (
    <AuthPanel>
      <AuthHeading>Troque a senha temporária</AuthHeading>
      <p className="text-center text-sm text-pretty text-muted">
        Você entrou com uma senha temporária em <span className="font-mono text-text">{email}</span>
        . Escolha a sua senha para continuar — é só desta vez.
      </p>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Senha temporária">
          <Input
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            autoComplete="current-password"
            autoFocus
            className="h-10"
          />
        </Field>
        <Field label="Senha nova (mínimo 8 caracteres)">
          <Input
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
            className="h-10"
          />
        </Field>
        <Field label="Repita a senha nova" error={error ?? undefined}>
          <Input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            className="h-10"
          />
        </Field>
        <Button type="submit" variant="primary" disabled={busy} className="h-10">
          <BusyContent busy={busy}>Trocar senha e entrar</BusyContent>
        </Button>
      </form>
    </AuthPanel>
  );
}
