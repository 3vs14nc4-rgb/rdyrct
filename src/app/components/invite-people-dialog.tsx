import { useRef, useState, type FormEvent } from "react";
import {
  INVITABLE_ROLES,
  type InvitableRole,
  type InvitesCreated,
  type UserOrg,
} from "@/shared/types";
import { oneOf } from "@/shared/lookup";
import { Link } from "@/app/ui/icons";
import { Button } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { MenuSelect } from "../ui/menu";
import { BusyContent } from "../ui/spinner";
import { useToast } from "../ui/toast";
import { EmailChips } from "./email-chips";
import { ROLE_OPTIONS, isEmail, splitEmails } from "../lib/members-data";
import { Tooltip } from "@/app/ui/tooltip";

const ROLE_HINT = {
  viewer: "Leitores veem links e estatísticas, sem alterar nada.",
  member: "Membros criam e editam links e veem as estatísticas.",
  admin: "Admins cuidam de links, domínios e equipe.",
} satisfies Record<InvitableRole, string>;

export type EmailInvites = { emails: string[]; role: InvitableRole; resend: boolean };

function sendLabel(count: number): string {
  return count > 1 ? `Enviar ${count} convites` : "Enviar convite";
}

function emailsError(emails: string[], needed: number, seatsLeft: number, limited: boolean) {
  if (emails.length === 0) return "Adicione um e-mail";
  return badEmailsError(emails) ?? (limited ? seatsError(needed, seatsLeft) : undefined);
}

function badEmailsError(emails: string[]): string | undefined {
  const bad = emails.filter((e) => !isEmail(e));
  if (bad.length === 0) return undefined;
  return bad.length === 1 ? `Não é um e-mail: ${bad[0]}` : `${bad.length} não são e-mails`;
}

function seatsError(count: number, seatsLeft: number): string | undefined {
  if (count <= seatsLeft) return undefined;
  return seatsLeft === 1 ? "Só 1 vaga livre" : `Só ${seatsLeft} vagas livres`;
}

function seatsLine(count: number, left: number): string {
  if (count === 0)
    return left === 1 ? "1 vaga livre no seu plano." : `${left} vagas livres no seu plano.`;
  return `${count} de ${left} vagas livres no seu plano.`;
}

export function InvitePeopleDialog({
  open,
  onOpenChange,
  org,
  seats,
  sendEmailInvites,
  createInvite,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  org: UserOrg;
  seats: { limit: number; left: number; invited: ReadonlySet<string> };
  sendEmailInvites: {
    mutate: (params: EmailInvites, opts?: { onSuccess?: (data: InvitesCreated) => void }) => void;
    isPending: boolean;
  };
  createInvite: { mutate: (role: InvitableRole) => void; isPending: boolean };
}) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [emails, setEmails] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [role, setRole] = useState<InvitableRole>("member");
  const [error, setError] = useState<string | undefined>();
  const retrying = useRef(false);
  const limited = org.plan !== "unlimited";
  const all = [...emails, ...splitEmails(draft)];
  const needed = all.filter((e) => !seats.invited.has(e.toLowerCase())).length;

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setEmails([]);
      setDraft("");
      setError(undefined);
      retrying.current = false;
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (sendEmailInvites.isPending) return;
    const reason = emailsError(all, needed, seats.left, limited);
    setEmails(all);
    setDraft("");
    setError(reason);
    if (reason) {
      input.current?.focus();
      return;
    }
    sendEmailInvites.mutate(
      // An address with an open invite was typed on purpose: send it again.
      { emails: all, role, resend: retrying.current || needed < all.length },
      {
        onSuccess: ({ failed, reused }) => {
          const sent = all.length - failed.length - reused.length;
          if (sent > 0) toast(sent > 1 ? `${sent} convites enviados` : "Convite enviado");
          if (failed.length === 0) return close(false);
          setEmails(failed);
          retrying.current = true;
          setError(
            failed.length > 1
              ? "Não deu para enviar para estes. Tente de novo, ou copie o link de convite."
              : "Não deu para enviar o e-mail. Copie o link de convite e mande você mesmo.",
          );
          input.current?.focus();
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={close} title="Convidar pessoas" size="lg">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <EmailChips
          ref={input}
          label="E-mails"
          emails={emails}
          onChange={(next) => {
            setEmails(next);
            setError(undefined);
          }}
          draft={draft}
          onDraftChange={(next) => {
            setDraft(next);
            setError(undefined);
          }}
          error={error}
          placeholder="pessoa@empresa.com.br"
        />
        <div className="grid items-center gap-x-4 gap-y-1.5 sm:grid-cols-2">
          <div>
            <span className="mb-1.5 block text-xs text-muted">Papel</span>
            <MenuSelect
              label="Papel"
              value={role}
              onChange={(next) => setRole(oneOf(INVITABLE_ROLES, next, "member"))}
              options={ROLE_OPTIONS}
            />
          </div>
          <p className="text-xs text-pretty text-muted sm:pt-5">{ROLE_HINT[role]}</p>
        </div>
        {limited && <p className="text-xs text-muted tnum">{seatsLine(needed, seats.left)}</p>}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Tooltip content="Link de uso único, válido por 7 dias. Não precisa de e-mail: copie e mande no WhatsApp.">
            <Button
              type="button"
              variant="ghost"
              className="mr-auto pl-2.5"
              disabled={createInvite.isPending}
              onClick={() => createInvite.mutate(role)}
            >
              <BusyContent busy={createInvite.isPending}>
                <span className="inline-flex items-center gap-1.5">
                  <Link size={15} aria-hidden /> Copiar link de convite
                </span>
              </BusyContent>
            </Button>
          </Tooltip>
          <Button type="button" variant="ghost" onClick={() => close(false)}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" disabled={sendEmailInvites.isPending}>
            <BusyContent busy={sendEmailInvites.isPending}>{sendLabel(all.length)}</BusyContent>
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
