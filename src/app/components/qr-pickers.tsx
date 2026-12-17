import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { Button } from "../ui/button";
import { IconCheck, IconAlertTriangle, IconX } from "@tabler/icons-react";
import { QR_CORNER_STYLES, QR_DOT_STYLES } from "@/shared/types";
import { errorMessage } from "@/app/lib/error-message";
import { cn } from "../ui/cn";
import { ColorChip, ColorChips } from "../ui/color-chips";
import { Segmented } from "../ui/segmented";
import { Spinner } from "../ui/spinner";
import { useToast } from "../ui/toast";
import { useCurrentOrg } from "../lib/current-org";
import { readPreparedQrLogo, uploadPreparedQrLogo } from "../lib/qr-logo-file";
import { qrContrast, toHex6 } from "../lib/qr-contrast";
import { hasTransparency, type QrLookValue, type QrPatch } from "../lib/qr-look";
import { OverflowTip } from "@/app/ui/overflow-tip";
import { Tooltip } from "@/app/ui/tooltip";

type DotStyle = (typeof QR_DOT_STYLES)[number];
type CornerStyle = (typeof QR_CORNER_STYLES)[number];

const DOT_NAMES = {
  rounded: "Arredondado",
  square: "Quadrado",
  dots: "Pontos",
  classy: "Clássico",
  "classy-rounded": "Clássico redondo",
  "extra-rounded": "Extra redondo",
} satisfies Record<DotStyle, string>;

const CORNER_NAMES = {
  "extra-rounded": "Extra redondo",
  rounded: "Arredondado",
  dot: "Ponto",
  square: "Quadrado",
  classy: "Clássico",
} satisfies Record<CornerStyle, string>;

const TEXT_ACTION =
  "cursor-pointer text-muted underline decoration-from-font underline-offset-2 [@media(hover:hover)]:hover:text-text";

const LOGO_SIZES = [
  { id: "0.25", label: "S" },
  { id: "0.35", label: "M" },
  { id: "0.5", label: "L" },
  { id: "0.65", label: "XL" },
] as const;
type LogoSizeId = (typeof LOGO_SIZES)[number]["id"];

function logoSizeId(size: number): LogoSizeId {
  let best: LogoSizeId = "0.35";
  for (const s of LOGO_SIZES) {
    if (Math.abs(Number(s.id) - size) < Math.abs(Number(best) - size)) best = s.id;
  }
  return best;
}

function roundedRect(
  x: number,
  y: number,
  w: number,
  h: number,
  [a, b, c, d]: [number, number, number, number],
) {
  return `M${x + a},${y} H${x + w - b} Q${x + w},${y} ${x + w},${y + b} V${y + h - c} Q${x + w},${y + h} ${x + w - c},${y + h} H${x + d} Q${x},${y + h} ${x},${y + h - d} V${y + a} Q${x},${y} ${x + a},${y} Z`;
}

function dotPath(style: DotStyle, x: number, y: number, z: number) {
  const all = (r: number): [number, number, number, number] => [r, r, r, r];
  switch (style) {
    case "square":
      return roundedRect(x, y, z, z, all(0));
    case "rounded":
      return roundedRect(x, y, z, z, all(z * 0.3));
    case "extra-rounded":
      return roundedRect(x, y, z, z, all(z * 0.5));
    case "classy":
      return roundedRect(x, y, z, z, [z * 0.5, 0, z * 0.5, 0]);
    case "classy-rounded":
      return roundedRect(x, y, z, z, [z * 0.5, z * 0.15, z * 0.5, z * 0.15]);
    case "dots":
      return `M${x + z / 2},${y + z * 0.08} a${z * 0.42},${z * 0.42} 0 1,0 0.01,0 Z`;
  }
}

function DotGlyph({ style }: { style: DotStyle }) {
  const cells = [
    [0, 0],
    [2, 0],
    [1, 1],
    [0, 2],
    [2, 2],
  ];
  return (
    <svg width="20" height="20" viewBox="0 0 30 30" fill="currentColor" aria-hidden>
      <path d={cells.map(([c, r]) => dotPath(style, 1 + c * 10, 1 + r * 10, 8)).join(" ")} />
    </svg>
  );
}

function CornerGlyph({ style }: { style: CornerStyle }) {
  const radii = {
    square: [0, 0],
    rounded: [5, 2],
    "extra-rounded": [9, 3],
    dot: [14, 4.5],
    classy: [0, 0],
  } satisfies Record<CornerStyle, [number, number]>;
  const [o, i] = radii[style];
  const outer =
    style === "classy"
      ? roundedRect(2, 2, 26, 26, [9, 0, 9, 0])
      : roundedRect(2, 2, 26, 26, [o, o, o, o]);
  const inner =
    style === "classy"
      ? roundedRect(10, 10, 10, 10, [4, 0, 4, 0])
      : roundedRect(10, 10, 10, 10, [i, i, i, i]);
  return (
    <svg width="20" height="20" viewBox="0 0 30 30" aria-hidden>
      <path d={outer} fill="none" stroke="currentColor" strokeWidth="3.5" />
      <path d={inner} fill="currentColor" />
    </svg>
  );
}

function IconPicker<V extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: readonly { value: V; name: string; face: ReactNode }[];
  value: string;
  onChange: (value: V) => void;
  disabled?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex w-fit max-w-full flex-wrap gap-1 rounded-[10px] bg-bg p-[3px]"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Tooltip key={o.value} content={o.name}>
            <button
              type="button"
              aria-label={o.name}
              aria-pressed={on}
              disabled={disabled}
              onClick={() => onChange(o.value)}
              className={cn(
                "grid size-[34px] cursor-pointer place-items-center rounded-[7px] transition-[color,background-color,box-shadow,scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent active:scale-[0.96] disabled:cursor-default disabled:active:scale-100",
                on
                  ? "bg-surface text-text shadow-[0_0_0_1.5px_var(--accent)]"
                  : "text-muted enabled:[@media(hover:hover)]:hover:text-text",
              )}
            >
              {o.face}
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}

function QrRow({
  title,
  sub,
  children,
  className,
  ...drop
}: {
  title: string;
  sub?: ReactNode;
  children: ReactNode;
  className?: string;
  onDragOver?: (e: DragEvent<HTMLDivElement>) => void;
  onDragLeave?: () => void;
  onDrop?: (e: DragEvent<HTMLDivElement>) => void;
}) {
  return (
    <div
      className={cn(
        "flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3",
        className,
      )}
      {...drop}
    >
      <div className="flex min-w-0 flex-col">
        <span className="text-sm font-semibold">{title}</span>
        {sub && <span className="text-xs text-muted">{sub}</span>}
      </div>
      <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2.5">{children}</div>
    </div>
  );
}

/** No on/off switch: switching off threw the file away, so switching back on meant uploading it again. */
function LogoRow({
  logo,
  logoSize,
  name,
  lockedOn,
  disabled,
  localOnly,
  onChange,
}: {
  logo: string;
  logoSize: number;
  localOnly?: boolean;
  name: string;
  lockedOn?: string;
  disabled?: boolean;
  onChange: (patch: QrPatch, fileName?: string) => void;
}) {
  const { org } = useCurrentOrg(!localOnly);
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  const prepare = localOnly
    ? readPreparedQrLogo
    : org && ((file: File) => uploadPreparedQrLogo(org.id, file));

  const take = async (file: File | undefined) => {
    if (!file || !prepare || busy || disabled) return;
    setBusy(true);
    try {
      onChange({ qrLogo: await prepare(file) }, file.name);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const pick = () => input.current?.click();

  const sub = busy ? (
    <span className="inline-flex items-center gap-1.5">
      <Spinner /> Preparando a imagem
    </span>
  ) : logo ? (
    <span className="flex min-w-0 items-baseline gap-1">
      <OverflowTip content={name}>
        <span className="max-w-48 truncate">{name}</span>
      </OverflowTip>
      {!disabled && (
        <>
          <span aria-hidden>·</span>
          <button type="button" onClick={pick} className={TEXT_ACTION}>
            Substituir
          </button>
          {!lockedOn && (
            <>
              <span aria-hidden>·</span>
              <button
                type="button"
                onClick={() => onChange({ qrLogo: "" })}
                className={TEXT_ACTION}
              >
                Remover
              </button>
            </>
          )}
        </>
      )}
    </span>
  ) : (
    "Nenhum"
  );

  return (
    <QrRow
      title="Logo"
      sub={sub}
      className={cn(dragging && "rounded-lg shadow-[0_0_0_1.5px_var(--accent)]")}
      onDragOver={(e) => {
        if (disabled) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        // `take` shows its own errors.
        void take(e.dataTransfer.files?.[0]);
      }}
    >
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label="Enviar uma imagem de logo"
        className="hidden"
        disabled={disabled}
        onChange={(e) => {
          void take(e.target.files?.[0]);
          // Reset, so picking the same file again fires again.
          e.target.value = "";
        }}
      />
      {logo ? (
        <fieldset disabled={disabled} className="contents">
          <Segmented
            label="Tamanho do logo"
            items={LOGO_SIZES}
            value={logoSizeId(logoSize)}
            onChange={(id) => onChange({ qrLogoSize: Number(id) })}
          />
        </fieldset>
      ) : (
        !disabled && (
          <Button size="sm" onClick={pick} disabled={busy}>
            Enviar
          </Button>
        )
      )}
    </QrRow>
  );
}

export function QrEditorRows({
  look,
  onChange,
  inherited = {},
  logoName,
  logoLockedOn,
  disabled,
  localLogo,
}: {
  look: QrLookValue;
  onChange: (patch: QrPatch, fileName?: string) => void;
  inherited?: Partial<Record<"dot" | "corner", boolean>>;
  logoName?: string;
  logoLockedOn?: string;
  disabled?: boolean;
  localLogo?: boolean;
}) {
  const seeThrough = hasTransparency(look.bg);
  const named = (name: string, fromOrg?: boolean) => (fromOrg ? `${name} (padrão)` : name);
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Personalização do QR</legend>
      <div className="flex flex-col [&>*+*]:shadow-[inset_0_1px_0_color-mix(in_oklab,var(--text)_8%,transparent)]">
        <QrRow title="Pontos" sub={named(DOT_NAMES[look.dot], inherited.dot)}>
          <IconPicker
            label="Pontos"
            value={look.dot}
            disabled={disabled}
            onChange={(v) => onChange({ qrStyle: v })}
            options={QR_DOT_STYLES.map((s) => ({
              value: s,
              name: DOT_NAMES[s],
              face: <DotGlyph style={s} />,
            }))}
          />
        </QrRow>
        <QrRow title="Cantos" sub={named(CORNER_NAMES[look.corner], inherited.corner)}>
          <IconPicker
            label="Cantos"
            value={look.corner}
            disabled={disabled}
            onChange={(v) => onChange({ qrCorner: v })}
            options={QR_CORNER_STYLES.map((s) => ({
              value: s,
              name: CORNER_NAMES[s],
              face: <CornerGlyph style={s} />,
            }))}
          />
        </QrRow>
        <QrRow
          title="Cores"
          sub={
            <TransparentToggle
              on={seeThrough}
              disabled={disabled}
              // Fully transparent is 8-digit hex with a zero alpha byte, the
              // value the API already stores for it.
              onChange={(on) => onChange({ qrBg: on ? `${toHex6(look.bg)}00` : toHex6(look.bg) })}
            />
          }
        >
          <ColorChips label="Cores">
            <ColorChip
              label="Pontos"
              value={look.dotColor}
              disabled={disabled}
              onChange={(v) => onChange({ qrColor: v })}
            />
            <ColorChip
              label="Cantos"
              value={look.cornerColor}
              disabled={disabled}
              onChange={(v) => onChange({ qrEyeColor: v })}
            />
            <ColorChip
              label="Fundo"
              value={look.bg}
              transparent={seeThrough}
              disabled={disabled}
              onChange={(v) => onChange({ qrBg: v })}
            />
          </ColorChips>
        </QrRow>
        <LogoRow
          logo={look.logo}
          logoSize={look.logoSize}
          name={logoName ?? "Seu logo"}
          lockedOn={logoLockedOn}
          disabled={disabled}
          localOnly={localLogo}
          onChange={onChange}
        />
      </div>
    </fieldset>
  );
}

/** A checkbox under "Colours": beside the chips it pushed them onto two lines on a phone. */
function TransparentToggle({
  on,
  onChange,
  disabled,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="mt-1 flex w-fit cursor-pointer items-center gap-1.5 has-[:disabled]:cursor-default">
      <input
        type="checkbox"
        checked={on}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="size-3.5 cursor-pointer accent-accent disabled:cursor-default"
      />
      Fundo transparente
    </label>
  );
}

export function QrContrastNote({
  look,
  short,
}: {
  look: Pick<QrLookValue, "dotColor" | "cornerColor" | "bg">;
  short?: boolean;
}) {
  const { level } = qrContrast({
    dots: look.dotColor,
    corners: look.cornerColor,
    background: look.bg,
  });
  const notes = {
    strong: { icon: "ok", long: "Contraste forte, lê bem", brief: "Contraste forte" },
    fair: {
      icon: "warn",
      long: "Contraste razoável: teste uma impressão antes",
      brief: "Contraste razoável",
    },
    low: { icon: "bad", long: "Contraste baixo, pode não ler", brief: "Contraste baixo" },
    inverted: {
      icon: "warn",
      long: "Claro sobre escuro: alguns leitores não enxergam",
      brief: "Claro sobre escuro",
    },
    transparent: {
      icon: "warn",
      long: "Lê só em superfície clara",
      brief: "Precisa de uma superfície clara",
    },
  } as const;
  const note = notes[level];
  return (
    <p
      role="status"
      className="flex items-center justify-center gap-1.5 text-center text-xs text-muted"
    >
      {note.icon === "ok" ? (
        <IconCheck size={13} className="shrink-0 text-mint" aria-hidden />
      ) : note.icon === "warn" ? (
        <IconAlertTriangle size={13} className="shrink-0 text-butter" aria-hidden />
      ) : (
        <IconX size={13} className="shrink-0 text-danger" aria-hidden />
      )}
      {short ? note.brief : note.long}
    </p>
  );
}
