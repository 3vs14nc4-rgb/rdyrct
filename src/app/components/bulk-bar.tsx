import { IconPrinter, IconQrcode, IconTrash, IconX } from "@tabler/icons-react";
import { formatInt } from "@/shared/format";
import { Spinner } from "../ui/spinner";
import { cn } from "../ui/cn";

const ACTION =
  "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-[background-color,scale] duration-150 ease-out active:scale-[0.97] disabled:cursor-default disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-bg [@media(hover:hover)]:hover:bg-bg/10";

export function BulkBar({
  count,
  onDownloadQr,
  onPrintQr,
  downloading,
  onDelete,
  onClear,
}: {
  count: number;
  onDownloadQr: () => void;
  onPrintQr?: () => void;
  downloading: boolean;
  onDelete?: () => void;
  onClear: () => void;
}) {
  return (
    <div
      role="toolbar"
      aria-label="Links selecionados"
      className="flex h-11 items-center gap-1 rounded-xl bg-text py-1.5 pr-1.5 pl-2 text-sm text-bg"
    >
      <button
        type="button"
        onClick={onClear}
        aria-label="Limpar seleção"
        className={cn(ACTION, "w-8 justify-center px-0")}
      >
        <IconX size={15} stroke={2} aria-hidden />
      </button>
      <span className="tnum" aria-live="polite">
        <b className="font-semibold">{formatInt(count)}</b> selecionados
      </span>
      <span className="flex-1" />
      <button type="button" onClick={onDownloadQr} disabled={downloading} className={ACTION}>
        {downloading ? (
          <Spinner className="size-3.5" />
        ) : (
          <IconQrcode size={15} stroke={1.75} aria-hidden />
        )}
        <span className="max-sm:hidden">Baixar códigos QR</span>
        <span className="sm:hidden">Códigos QR</span>
      </button>
      {onPrintQr && (
        <button type="button" onClick={onPrintQr} disabled={downloading} className={ACTION}>
          <IconPrinter size={15} stroke={1.75} aria-hidden />
          <span className="max-sm:hidden">Imprimir QR</span>
          <span className="sm:hidden">Imprimir</span>
        </button>
      )}
      {onDelete && (
        <button type="button" onClick={onDelete} className={ACTION}>
          <IconTrash size={15} stroke={1.75} aria-hidden /> Apagar
        </button>
      )}
    </div>
  );
}
