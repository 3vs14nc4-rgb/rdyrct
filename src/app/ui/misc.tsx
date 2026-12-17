import { useRef, type ReactNode, type ThHTMLAttributes, type TdHTMLAttributes } from "react";
import { HrefLink } from "../lib/router-search";
import { Button } from "./button";
import { cn } from "./cn";
import { BusyContent } from "./spinner";
import { OverflowTip } from "./overflow-tip";
import { useScrollFade } from "./scroll-fade";
import { Tooltip } from "./tooltip";
import {
  BuildingIcon,
  CardIcon,
  ChartIcon,
  GearIcon,
  GlobeIcon,
  GridIcon,
  KeyIcon,
  LayersIcon,
  LinkIcon,
  PageIcon,
  UsersIcon,
} from "./nav-icons";

const badgeColors = {
  muted: "border-border text-muted",
  accent: "border-accent/40 text-accent",
  mint: "border-accent-2/40 text-accent-2",
  pink: "border-pink/40 text-pink",
  butter: "border-butter/40 text-butter",
};

export function Badge({
  color = "muted",
  className,
  children,
}: {
  color?: "muted" | "accent" | "mint" | "pink" | "butter";
  className?: string;
  children: ReactNode;
}) {
  return (
    // Figtree sits high in its line box, so equal padding left the words
    // above the middle. Trimmed to cap height and baseline, the padding is
    // what centres them; a browser without text-box keeps the line box.
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 overflow-hidden rounded-full border px-2 py-0.5 text-2xs tracking-wide text-ellipsis whitespace-nowrap [&>svg]:shrink-0 supports-[text-box:trim-both_cap_alphabetic]:py-1.5 supports-[text-box:trim-both_cap_alphabetic]:[text-box:trim-both_cap_alphabetic]",
        badgeColors[color],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SlugLink({
  to,
  slug,
  title,
  className,
}: {
  to: string;
  slug: string;
  title?: string;
  className?: string;
}) {
  const text = title ? `/${slug} · ${title}` : `/${slug}`;
  return (
    <OverflowTip content={text}>
      <HrefLink
        href={to}
        className={cn("min-w-0 max-w-full truncate text-accent hover:underline", className)}
      >
        <span className="font-mono">/{slug}</span>
        {title && <span> · {title}</span>}
      </HrefLink>
    </OverflowTip>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("min-w-0 rounded-xl bg-surface p-4 smooth-shadow-ring-xs", className)}>
      {children}
    </div>
  );
}

export function Table({
  children,
  fixed,
  minWidth,
  className,
}: {
  children: ReactNode;
  fixed?: boolean;
  className?: string;
  minWidth?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  useScrollFade(scroller);
  return (
    // overscroll-x-none, not -contain: `contain` still rubber-bands at each end, and that bounce
    // drags the table off its own background. The fade masks the inner box only.
    <div className={cn("overflow-hidden rounded-xl bg-surface smooth-shadow-ring-xs", className)}>
      <div ref={scroller} className="overflow-x-auto overscroll-x-none">
        <table
          className={cn(
            "w-full text-sm [&_tbody_tr]:transition-colors [@media(hover:hover)]:[&_tbody_tr]:hover:bg-surface-2/40",
            fixed && "table-fixed",
            minWidth,
          )}
        >
          {children}
        </table>
      </div>
    </div>
  );
}

export function Th({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        "border-b border-border px-4 py-2.5 text-left text-xs font-medium whitespace-nowrap text-muted",
        className,
      )}
      {...props}
    />
  );
}

export function Td({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("border-b border-border/50 px-4 py-2.5", className)} {...props} />;
}

export function EmptyState({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl py-14 text-center smooth-shadow-ring-xs">
      <p className="max-w-full truncate font-semibold" title={title}>
        {title}
      </p>
      {hint && <p className="max-w-sm text-sm text-pretty text-muted">{hint}</p>}
      {action}
    </div>
  );
}

// An error is not an answer: drawn as "nothing here yet", an outage reads as lost data (#487).
export function LoadError({
  title,
  hint = "Seus dados estão bem. Tente de novo em instantes ou confira sua conexão.",
  onRetry,
  retrying,
}: {
  title: string;
  hint?: string;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <div role="alert">
      <EmptyState
        title={title}
        hint={hint}
        action={
          <Button variant="outline" onClick={onRetry} aria-busy={retrying || undefined}>
            <BusyContent busy={retrying}>Tentar de novo</BusyContent>
          </Button>
        }
      />
    </div>
  );
}

const PAGE_ICONS = {
  Início: GridIcon,
  Dashboard: GridIcon,
  Estatísticas: ChartIcon,
  Analytics: ChartIcon,
  Links: LinkIcon,
  Página: PageIcon,
  Domínios: GlobeIcon,
  Domains: GlobeIcon,
  Equipe: UsersIcon,
  Members: UsersIcon,
  Organização: BuildingIcon,
  Organization: BuildingIcon,
  API: KeyIcon,
  Plano: CardIcon,
  Billing: CardIcon,
  Ajustes: GearIcon,
  Settings: GearIcon,
  Importar: LinkIcon,
  Plataforma: LayersIcon,
  Platform: LayersIcon,
};

/** Texto explicativo mora aqui: '?' com tooltip, nunca solto na tela. */
export function Helptip({ text, label = "Ajuda" }: { text: string; label?: string }) {
  return (
    <Tooltip content={text}>
      <button
        type="button"
        aria-label={label}
        className="grid size-5 shrink-0 cursor-help place-items-center rounded-full text-2xs font-bold text-muted ring-1 ring-border transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
      >
        ?
      </button>
    </Tooltip>
  );
}

export function PageHeader({
  title,
  sub,
  action,
  help,
}: {
  title: string;
  sub?: ReactNode;
  action?: ReactNode;
  help?: string;
}) {
  // SAFETY: unknown titles yield undefined and render no icon.
  const Icon = PAGE_ICONS[title as keyof typeof PAGE_ICONS] ?? LinkIcon;
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1
          className="flex min-w-0 items-center gap-2 text-xl font-semibold tracking-tight whitespace-nowrap"
          title={title}
        >
          <Icon aria-hidden className="size-5 shrink-0 text-accent" />
          <span className="truncate">{title}</span>
          {help && <Helptip text={help} label={`Ajuda: ${title}`} />}
        </h1>
        {sub && <p className="mt-1 truncate text-sm text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
