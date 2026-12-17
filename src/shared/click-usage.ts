/** Redirects never stop: past the cap a link keeps redirecting and its clicks are not recorded. */
import { PLAN_LIMITS, type OrgPlan } from "./types";
import { SUPPORT_EMAIL } from "./support";

export const CLICK_WARN_SHARE = 0.8;

export function monthKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 7);
}

export function nextMonthStart(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}

export type ClickUsageLevel = "under" | "near" | "reached";

export function clickUsageLevel(clicks: number, limit: number): ClickUsageLevel {
  if (clicks >= limit) return "reached";
  if (clicks >= limit * CLICK_WARN_SHARE) return "near";
  return "under";
}

const EXACT = new Intl.NumberFormat("pt-BR");

/** Exact, since the app's compact 4.1k is too coarse near the cap. */
export function exactCount(n: number): string {
  return EXACT.format(n);
}

const MONTH = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });
const DAY = new Intl.DateTimeFormat("pt-BR", { month: "long", day: "numeric", timeZone: "UTC" });

export function monthName(ms: number): string {
  return MONTH.format(ms);
}

export function resetDay(ms: number): string {
  return DAY.format(nextMonthStart(ms));
}

export function moreClicksLine(plan: OrgPlan): string | null {
  const hobby = exactCount(PLAN_LIMITS.hobby.trackedClicks);
  const pro = exactCount(PLAN_LIMITS.pro.trackedClicks);
  if (plan === "free") return `O Hobby conta ${hobby} cliques por mês, e o Pro ${pro}.`;
  if (plan === "hobby") return `O Pro conta ${pro} cliques por mês.`;
  return null;
}

function writeForMoreLine(isOwner: boolean): string {
  return isOwner
    ? `Para mais, escreva para ${SUPPORT_EMAIL}.`
    : `O dono pode escrever para ${SUPPORT_EMAIL} pedindo mais.`;
}

export function reachedSentence(limit: number, now: number): string {
  return `Seus links continuam funcionando. Cliques acima de ${exactCount(limit)} neste mês não são contados até ${resetDay(now)}.`;
}

export function nearSentence(limit: number, now: number): string {
  return `Acima de ${exactCount(limit)}, seus links continuam funcionando, mas os cliques não são contados até ${resetDay(now)}.`;
}

/** Says "this organization", not a name: the default "jane's links" reads badly. */
export function clickCapNotice(
  org: { plan: OrgPlan; role?: string } | null | undefined,
  usage: { clicks: number; limit: number } | undefined,
  now: number,
): { text: string; offerUpgrade: boolean } | null {
  if (!org || !usage) return null;
  const isOwner = org.role === "owner";
  const level = clickUsageLevel(usage.clicks, usage.limit);
  if (level === "under") return null;
  const more = moreClicksLine(org.plan) !== null;
  const limit = exactCount(usage.limit);
  const next = !more
    ? ` ${writeForMoreLine(isOwner)}`
    : isOwner
      ? " Suba de plano para contá-los."
      : " O dono pode subir de plano para contá-los.";
  const text =
    level === "reached"
      ? // The cap, not the count: after a downgrade the count can be far past
        // it, and "recorded its 5,000" would then be false.
        `Esta organização atingiu os ${limit} cliques que o plano conta em ${monthName(now)}. ${reachedSentence(usage.limit, now)}${next}`
      : `Esta organização registrou ${exactCount(usage.clicks)} dos ${limit} cliques que o plano conta neste mês. ${nearSentence(usage.limit, now)}`;
  return { text, offerUpgrade: more && isOwner };
}
