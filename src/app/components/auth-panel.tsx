import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { cn } from "../ui/cn";
import { Logo } from "../ui/logo";
import type { InvitePreview, OrgRole } from "@/shared/types";

export function AuthPanel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="grid min-h-dvh place-items-center px-3 py-10 sm:px-6 sm:py-20">
      {/* The card and its logo travel into the app (setup-arrive in styles.css). */}
      <div
        data-setup-card
        className={cn(
          "flex w-full max-w-[380px] flex-col gap-4 sm:rounded-2xl sm:bg-surface sm:p-7 sm:smooth-shadow-ring-xl",
          className,
        )}
      >
        <Link
          to="/"
          aria-label="Primire Links, início"
          data-setup-logo
          className="self-center text-base"
        >
          <Logo />
        </Link>
        {children}
      </div>
    </div>
  );
}

export function AuthHeading({ children }: { children: ReactNode }) {
  return <h1 className="text-center text-lg font-semibold text-balance">{children}</h1>;
}

export const AUTH_LINK =
  "cursor-pointer text-text underline decoration-border underline-offset-[3px] transition-[text-decoration-color] duration-150 [@media(hover:hover)]:hover:decoration-current";

function inviteTokenOf(next: string): string | null {
  const m = next.match(/^\/invite\/([^/?#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

const ROLE_WITH_ARTICLE = {
  owner: "dono",
  admin: "admin",
  member: "membro",
  viewer: "leitor",
} satisfies Record<OrgRole, string>;

function OrgInitial({ name, size = 28 }: { name: string; size?: 28 | 48 }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center bg-accent font-extrabold text-bg",
        size === 48 ? "size-12 rounded-[14px] text-xl" : "size-7 rounded-lg text-xs",
      )}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

export function InviteBanner({ next }: { next: string }) {
  const token = inviteTokenOf(next);
  const preview = useQuery<InvitePreview>({
    // The same key the invite page reads, so it arrives already cached.
    queryKey: ["invite", token],
    queryFn: () => api(`/invites/${token}`),
    enabled: !!token,
    retry: false,
  });
  if (!token || !preview.data) return null;
  return (
    <div className="flex items-center gap-2.5 rounded-[10px] bg-surface px-3 py-2.5 sm:bg-bg">
      <OrgInitial name={preview.data.orgName} />
      <p className="text-sm">
        Depois você entra em <b className="font-semibold">{preview.data.orgName}</b> como{" "}
        {ROLE_WITH_ARTICLE[preview.data.role]}.
      </p>
    </div>
  );
}

const ROLE_SAYS = {
  owner: "O dono cuida da organização, do plano e da equipe.",
  admin: "Admins cuidam de links, domínios e equipe.",
  member: "Membros criam e editam links e veem as estatísticas.",
  viewer: "Leitores veem links e estatísticas.",
} satisfies Record<OrgRole, string>;

export function InviteJoinCard({
  preview,
  actions,
}: {
  preview: InvitePreview;
  actions: ReactNode;
}) {
  const inviter = preview.invitedBy;
  return (
    <AuthPanel className="text-center">
      <span className="self-center">
        <OrgInitial name={preview.orgName} size={48} />
      </span>
      <AuthHeading>Entrar em {preview.orgName}</AuthHeading>
      <p className="text-sm text-pretty text-muted">
        {inviter ? (
          <>
            <b className="font-semibold text-text">{inviter}</b> convidou você
          </>
        ) : (
          "Você foi convidado"
        )}{" "}
        as {ROLE_WITH_ARTICLE[preview.role].split(" ")[0]}{" "}
        <b className="font-semibold text-text">{preview.role}</b>. {ROLE_SAYS[preview.role]}
      </p>
      {actions}
    </AuthPanel>
  );
}
