import type { InviteDTO, OrgRole } from "@/shared/types";

export type InviteRowData = InviteDTO & {
  invitedByName?: string | null;
};

export const ROLE_LABEL = {
  owner: "Dono",
  admin: "Admin",
  member: "Membro",
  viewer: "Leitor",
} satisfies Record<OrgRole, string>;

const DAY_MS = 86_400_000;
const ONLINE_MS = 5 * 60_000;

const MONTH_DAY = new Intl.DateTimeFormat("pt-BR", { month: "short", day: "numeric" });

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function lastActiveLabel(ts: number | null, now = Date.now()): string {
  if (ts == null) return "Nunca";
  if (now - ts < ONLINE_MS) return "Online agora";
  const days = Math.round((startOfDay(now) - startOfDay(ts)) / DAY_MS);
  if (days <= 0) return "Hoje";
  if (days === 1) return "Ontem";
  if (days < 7) return `há ${days} dias`;
  return MONTH_DAY.format(new Date(ts));
}

export function expiresLabel(ts: number): string {
  return `Expira em ${MONTH_DAY.format(new Date(ts))}`;
}

export function splitEmails(text: string): string[] {
  return text
    .split(/[\s,;]+/)
    .map((e) => e.trim())
    .filter(Boolean);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(text: string): boolean {
  return EMAIL_RE.test(text);
}

export const ROLE_OPTIONS = [
  { value: "viewer", label: "Leitor" },
  { value: "member", label: "Membro" },
  { value: "admin", label: "Admin" },
];
