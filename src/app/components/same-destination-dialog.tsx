import { useEffect, useState } from "react";
import { Info } from "@/app/ui/icons";
import { Button } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { Field } from "../ui/field";
import { MenuSelect } from "../ui/menu";
import { Tooltip } from "../ui/tooltip";
import type { LinkDTO } from "@/shared/types";

/** Offers to add the new address to a matching link instead of forking a duplicate (#38). */
const COPY = {
  one: {
    title: "Este destino já tem um link",
    body: "Este destino já pertence a um link. Adicione este endereço a ele para as configurações e análises ficarem juntas.",
  },
  many: {
    title: "Este destino já tem links",
    body: "Este destino já pertence a estes links. Adicione este endereço a um deles para as configurações e análises ficarem juntas.",
  },
};

function MatchChoice({
  matchedLinks,
  selectedId,
  onSelect,
}: {
  matchedLinks: LinkDTO[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const only = matchedLinks.length <= 1 ? matchedLinks[0] : null;
  if (matchedLinks.length <= 1)
    return (
      <p className="rounded-lg border border-border bg-surface-2 px-3 py-2 font-mono text-xs wrap-break-word">
        {only?.url}
      </p>
    );
  return (
    <Field label="Link">
      <MenuSelect
        label="Link existente"
        value={selectedId}
        onChange={onSelect}
        options={[
          { value: "", label: "Escolha um link…" },
          ...matchedLinks.map((l) => ({ value: l.id, label: l.url })),
        ]}
      />
    </Field>
  );
}

export function SameDestinationDialog({
  matchedLinks,
  onClose,
  onAddToExisting,
  onCreateSeparate,
  pending,
}: {
  matchedLinks: LinkDTO[] | null;
  onClose: () => void;
  onAddToExisting: (link: LinkDTO) => void;
  onCreateSeparate: () => void;
  pending: boolean;
}) {
  const [selectedId, setSelectedId] = useState("");

  useEffect(() => {
    setSelectedId(matchedLinks?.length === 1 ? matchedLinks[0].id : "");
  }, [matchedLinks]);

  // Stays mounted while closing so the Dialog can play its exit.
  const matches = matchedLinks ?? [];
  const copy = matches.length > 1 ? COPY.many : COPY.one;
  const selected = matches.find((l) => l.id === selectedId) ?? null;

  return (
    <Dialog
      open={matches.length > 0}
      onOpenChange={(o) => !o && onClose()}
      title={copy.title}
      nested
    >
      <div className="flex flex-col gap-4">
        <p className="flex items-start gap-1.5 text-sm">
          {copy.body}
          <Tooltip content="Adicionar parâmetros UTM, em vez disso, acompanha cada link separadamente. Um alias simples compartilha os cliques com o link ao qual você o adiciona.">
            <button
              type="button"
              aria-label="Alias ou parâmetros UTM"
              className="relative mt-0.5 shrink-0 cursor-help text-muted after:absolute after:-inset-1.5 hover:text-text"
            >
              <Info size={13} />
            </button>
          </Tooltip>
        </p>

        <MatchChoice matchedLinks={matches} selectedId={selectedId} onSelect={setSelectedId} />

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button variant="outline" onClick={onCreateSeparate} disabled={pending}>
            Criar link separado
          </Button>
          <Button
            variant="primary"
            disabled={pending || !selected}
            onClick={() => selected && onAddToExisting(selected)}
          >
            Adicionar
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
