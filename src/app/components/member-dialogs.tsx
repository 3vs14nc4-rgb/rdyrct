import { type UseMutationResult } from "@tanstack/react-query";
import { INVITABLE_ROLES, type InvitableRole } from "@/shared/types";
import { oneOf } from "@/shared/lookup";
import { Button } from "../ui/button";
import { ConfirmDialog } from "../ui/confirm-dialog";
import { Dialog } from "../ui/dialog";
import { Field, Select } from "../ui/field";
import { BusyContent } from "../ui/spinner";

export function RemoveMemberDialog({
  member,
  onClose,
  remove,
}: {
  member: { userId: string; name: string };
  onClose: () => void;
  remove: UseMutationResult<unknown, Error, string, unknown>;
}) {
  return (
    <ConfirmDialog
      title="Remover membro?"
      open
      onClose={onClose}
      onConfirm={() => {
        remove.mutate(member.userId, {
          onSuccess: onClose,
        });
      }}
      confirmLabel="Remover membro"
      danger
      pending={remove.isPending}
    >
      Remover <span className="font-medium">{member.name}</span> desta organização? A pessoa perderá
      o acesso a todos os links e domínios compartilhados.
    </ConfirmDialog>
  );
}

export function InviteMemberDialog({
  open,
  onOpenChange,
  role,
  onRoleChange,
  onCreate,
  isCreating,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: InvitableRole;
  onRoleChange: (role: InvitableRole) => void;
  onCreate: () => void;
  isCreating: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Convidar alguém da equipe">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">
          Cria um link de convite de uso único (válido por 7 dias). Ele é copiado para sua área de
          transferência, para você compartilhar como quiser.
        </p>
        <Field label="Papel">
          <Select
            value={role}
            onChange={(e) => onRoleChange(oneOf(INVITABLE_ROLES, e.target.value, "member"))}
          >
            <option value="viewer">visualizador · somente leitura</option>
            <option value="member">membro · gerencia links</option>
            <option value="admin">admin · gerencia links e equipe</option>
          </Select>
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={isCreating} onClick={onCreate}>
            <BusyContent busy={isCreating}>Criar link de convite</BusyContent>
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
