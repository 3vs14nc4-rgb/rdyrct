import { useState, type FormEvent } from "react";
import { formatInt } from "@/shared/format";
import { useHeld } from "../lib/use-held";
import type { LinkDTO } from "@/shared/types";
import { Dialog } from "../ui/dialog";
import { Button } from "../ui/button";
import { BusyContent } from "../ui/spinner";
import { useToast } from "../ui/toast";
import { useLinkMutations } from "../lib/hooks";
import { ApiError } from "../lib/api";
import { addressOf } from "../lib/links-data";
import posthog from "../lib/posthog";

const n = formatInt;

function warning(links: LinkDTO[]): string {
  const clicks = links.reduce((sum, link) => sum + link.clicks, 0);
  if (links.length === 1) {
    const history =
      clicks === 0
        ? "Ele ainda não tem cliques."
        : `O histórico de ${n(clicks)} ${clicks === 1 ? "clique" : "cliques"} dele vai junto.`;
    return `O link curto e o código QR dele param de funcionar na hora, incluindo cópias impressas. ${history} Isso não pode ser desfeito.`;
  }
  const history =
    clicks === 0
      ? "Eles ainda não têm cliques."
      : `O histórico de ${n(clicks)} ${clicks === 1 ? "clique" : "cliques"} deles vai junto.`;
  return `Estes links curtos e os códigos QR deles param de funcionar na hora, incluindo cópias impressas. ${history} Isso não pode ser desfeito.`;
}

export function DeleteLinkDialog({
  orgId,
  links,
  onClose,
  onDeleted,
}: {
  orgId: string;
  links: LinkDTO[] | null;
  onClose: () => void;
  onDeleted?: (ids: string[]) => void;
}) {
  const open = !!links && links.length > 0;
  // Kept through the close animation, so the title does not blank out.
  const shown = useHeld(open ? links : null) ?? [];

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={
        shown.length === 1 ? `Apagar ${addressOf(shown[0])}?` : `Apagar ${n(shown.length)} links?`
      }
    >
      {open && (
        <DeleteForm
          key={shown.map((l) => l.id).join()}
          orgId={orgId}
          links={shown}
          onClose={onClose}
          onDeleted={onDeleted}
        />
      )}
    </Dialog>
  );
}

function DeleteForm({
  orgId,
  links,
  onClose,
  onDeleted,
}: {
  orgId: string;
  links: LinkDTO[];
  onClose: () => void;
  onDeleted?: (ids: string[]) => void;
}) {
  const toast = useToast();
  const { remove } = useLinkMutations(orgId);
  const [busy, setBusy] = useState(false);
  const single = links.length === 1;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const done: string[] = [];
    try {
      // One at a time: each delete answers with the quota it leaves, and the cache keeps the freshest.
      for (const link of links) {
        // react-doctor-disable-next-line react-doctor/async-await-in-loop -- one at a time on purpose, see above.
        await remove.mutateAsync(link.id);
        done.push(link.id);
        posthog.capture("link_deleted", { had_custom_domain: link.domainId !== null });
      }
      toast(single ? "Link apagado" : `${n(done.length)} links apagados`);
      onDeleted?.(done);
      onClose();
    } catch (e) {
      const why = e instanceof ApiError ? e.message : "Algo deu errado";
      toast(
        done.length ? `Apagados ${n(done.length)} de ${n(links.length)}. ${why}` : why,
        "error",
      );
      if (done.length) onDeleted?.(done);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4" noValidate>
      <p className="text-sm text-pretty text-muted">{warning(links)}</p>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" disabled={busy}>
          <BusyContent busy={busy}>
            {single ? "Apagar link" : `Apagar ${n(links.length)} links`}
          </BusyContent>
        </Button>
      </div>
    </form>
  );
}
