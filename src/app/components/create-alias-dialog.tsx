import { useState } from "react";
import { Dialog } from "../ui/dialog";
import { Field, Input } from "../ui/field";
import { Button } from "../ui/button";
import { BusyContent } from "../ui/spinner";
import { useToast } from "../ui/toast";
import { useAddressMutations } from "../lib/hooks";
import { withErrorToast } from "../lib/mutation-toast";
import posthog from "../lib/posthog";
import type { LinkDTO } from "@/shared/types";

function CreateAliasForm({
  orgId,
  link,
  onClose,
}: {
  orgId: string;
  link: LinkDTO;
  onClose: () => void;
}) {
  const toast = useToast();
  const { create } = useAddressMutations(orgId, link.id);
  const [slug, setSlug] = useState("");

  // An alias shares its link's domain (#38), so a shared-domain link gets a random slug.
  const slugLocked = !link.domainId;

  const onSubmit = () => {
    create.mutate(
      { slug: slug.trim() },
      {
        onSuccess: () => {
          posthog.capture("link_alias_created", { has_custom_slug: Boolean(slug.trim()) });
          toast("Alias adicionado");
          onClose();
        },
        onError: withErrorToast(toast),
      },
    );
  };

  return (
    <>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">
          Adicionar outro endereço em{" "}
          <span className="font-mono text-text">{new URL(link.url).host}</span> que redireciona para
          o mesmo destino de <span className="font-mono text-text">/{link.slug}</span>.
        </p>

        <Field
          label="Final do link"
          hint={
            slugLocked
              ? "Links no domínio compartilhado ganham um final aleatório."
              : "Deixe vazio para um aleatório"
          }
        >
          <Input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder={slugLocked ? "aleatorio" : "promo-2026"}
            disabled={slugLocked}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
        </Field>
      </div>

      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={create.isPending}>
          Cancelar
        </Button>
        <Button variant="primary" onClick={onSubmit} disabled={create.isPending}>
          <BusyContent busy={create.isPending}>Criar alias</BusyContent>
        </Button>
      </div>
    </>
  );
}

export function CreateAliasDialog({
  orgId,
  link,
  onClose,
}: {
  orgId: string;
  link: LinkDTO | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!link} onOpenChange={(o) => !o && onClose()} title="Criar alias">
      {link && <CreateAliasForm key={link.id} orgId={orgId} link={link} onClose={onClose} />}
    </Dialog>
  );
}
