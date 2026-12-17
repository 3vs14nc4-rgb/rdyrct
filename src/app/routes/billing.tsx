import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { IconCalendarMonth, IconCalendarStats } from "@tabler/icons-react";
import { useAwaitWebhook } from "../lib/await-webhook";
import { settle } from "../lib/route-preload";
import { NotFound } from "./not-found";
import { errorMessage } from "@/app/lib/error-message";
import confetti from "canvas-confetti";
import {
  AnimatePresence,
  LazyMotion,
  MotionConfig,
  domAnimation,
  m,
  useReducedMotion,
} from "motion/react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  billingDetailsQuery,
  clickUsageQuery,
  domainsQuery,
  linkQuotaUsageQuery,
  membersQuery,
  useBillingDetails,
  useCurrentUser,
  useLinkQuotaUsage,
  useClickUsage,
  useMembers,
  useDomains,
  useCheckout,
  usePortal,
  useConfirmCheckout,
  userQuery,
} from "../lib/hooks";
import { shortDate } from "../lib/dates";
import { useCurrentOrg } from "../lib/current-org";
import {
  PLAN_LIMITS,
  PLAN_PRICES,
  PLAN_PRICES_YEARLY,
  YEARLY_DISCOUNT_LABEL,
  type AccountTier,
  type BillingDetails,
  type ClickUsage,
  type Invoice,
  type PaymentCard,
  type OrgPlan,
  type PlanLimits,
} from "@/shared/types";
import {
  clickUsageLevel,
  exactCount,
  nearSentence,
  reachedSentence,
  resetDay,
} from "@/shared/click-usage";
import { Check, Download } from "@/app/ui/icons";
import { Button } from "../ui/button";
import { cn } from "../ui/cn";
import { Dialog, DialogClose, DialogTitle } from "../ui/dialog";
import { PageHeader } from "../ui/misc";
import { Segmented } from "../ui/segmented";
import { SettingsGroup, SettingsRow } from "../ui/settings-rows";
import { EnterpriseNote } from "../components/enterprise-note";
import { ELILINK_SITE } from "@/shared/site";
import { SUPPORT_EMAIL } from "@/shared/support";
import { BusyContent } from "../ui/spinner";
import { Skeleton } from "../ui/skeleton";
import { BillingSkeleton } from "../components/skeletons";
import { useShake } from "../lib/use-shake";
import { showsCancelNotice, showsConfirmingNotice } from "../lib/plan-status-notes";
import { useToast } from "../ui/toast";
import posthog from "../lib/posthog";
import { useSavePendingQrStyle } from "../lib/pending-qr-style";
import { shouldOfferFirstLink } from "../lib/billing-page";
import { Tooltip } from "@/app/ui/tooltip";

type Shake = Record<"hobby" | "pro" | "portal", ReturnType<typeof useShake>>;

type BillingInterval = "month" | "year";

type PlanActionSnapshot = {
  plan: OrgPlan;
  tier: AccountTier;
  limits: PlanLimits;
  hasBillingAccount: boolean;
  comped: boolean;
  checkoutPlan: "hobby" | "pro" | null;
  showPortalOverlay: boolean;
  confirmTimedOut: boolean;
  cancelAtPeriodEnd: boolean;
  periodEnd: number | null;
  interval: "month" | "year" | null;
};

type PlanActionCommands = {
  shake: Shake;
  onUpgrade: (target: "hobby" | "pro", interval: BillingInterval) => void;
  onPortal: () => void;
};

type UsageSnapshot = {
  plan: OrgPlan;
  org: { id: string; name: string; plan: OrgPlan; limits: PlanLimits } | null;
  linkQuotaCount: number | undefined;
  clickUsage: ClickUsage | undefined;
  memberCount: number;
  domainCount: number;
  ownedOrgs: number;
  ownedOrgLimit: number;
  loading: boolean;
};

type PortalState = {
  plan: OrgPlan;
  cancelAtPeriodEnd: boolean;
  periodEnd: number | null;
  interval: "month" | "year" | null;
};

const PORTAL_SNAPSHOT_KEY = "billing:portal-snapshot";

function portalState(user?: {
  plan: OrgPlan;
  polarSubscriptionCancelAtPeriodEnd: boolean;
  polarSubscriptionCurrentPeriodEnd: number | null;
  polarSubscriptionInterval: "month" | "year" | null;
}): PortalState {
  if (!user) return { plan: "free", cancelAtPeriodEnd: false, periodEnd: null, interval: null };
  return {
    plan: user.plan,
    cancelAtPeriodEnd: user.polarSubscriptionCancelAtPeriodEnd,
    periodEnd: user.polarSubscriptionCurrentPeriodEnd,
    interval: user.polarSubscriptionInterval,
  };
}

function billingSnapshot(state: PortalState) {
  // JSON, not join: a join renders null as "", so "no period end" and "" compare equal and the wait would end on a change that never happened.
  return JSON.stringify([state.plan, state.cancelAtPeriodEnd, state.periodEnd, state.interval]);
}

const PLAN_LABEL = {
  free: "Free",
  hobby: "Hobby",
  pro: "Pro",
  unlimited: "Ilimitado (instância autohospedada)",
} satisfies Record<OrgPlan, string>;

const PLAN_ORDER = ["free", "hobby", "pro"] as const;
type SellablePlan = (typeof PLAN_ORDER)[number];

function planFeatures(plan: SellablePlan): string[] {
  const limits = PLAN_LIMITS[plan];
  return [
    `${exactCount(limits.links)} links`,
    `${limits.members} membros`,
    ...(limits.domains === 0
      ? []
      : [
          limits.domains === 1
            ? "1 domínio personalizado"
            : `${limits.domains} domínios personalizados`,
        ]),
    ...(limits.orgs > 1 ? [`${limits.orgs} organizações`] : []),
    `${limits.analyticsDays} dias de estatísticas`,
    `${exactCount(limits.trackedClicks)} cliques por mês`,
    ...(limits.qrCustom ? ["Logotipo e cores no QR"] : []),
  ];
}

function planPrice(plan: SellablePlan, interval: BillingInterval): string {
  if (plan === "free") return "$0";
  return interval === "year" ? PLAN_PRICES_YEARLY[plan] : PLAN_PRICES[plan];
}

const INTERVAL_ITEMS = [
  { id: "month", label: "Mensal", icon: IconCalendarMonth },
  { id: "year", label: `Anual, ${YEARLY_DISCOUNT_LABEL.toLowerCase()}`, icon: IconCalendarStats },
] as const satisfies readonly {
  id: BillingInterval;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
}[];

function IntervalSwitch({
  interval,
  onChange,
}: {
  interval: BillingInterval;
  onChange: (next: BillingInterval) => void;
}) {
  return (
    <Segmented
      label="Ciclo de cobrança"
      items={INTERVAL_ITEMS}
      value={interval}
      onChange={onChange}
    />
  );
}

function PlanCard({
  plan,
  current,
  interval,
  action,
}: {
  plan: SellablePlan;
  current: boolean;
  interval: BillingInterval;
  action: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-xl bg-surface p-4",
        current
          ? "shadow-[0_0_0_1.5px_var(--accent),0_1px_2px_rgb(0_0_0/0.06)]"
          : "smooth-shadow-ring-xs",
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-semibold">{PLAN_LABEL[plan]}</h3>
        {current && <span className="text-xs text-muted">Seu plano</span>}
      </div>
      <p className="tnum">
        <span className="text-xl font-semibold">{planPrice(plan, interval)}</span>{" "}
        <span className="text-sm text-muted">
          {plan !== "free" && interval === "year" ? "por mês, cobrado anualmente" : "por mês"}
        </span>
      </p>
      <ul className="flex flex-col gap-1.5 text-sm tnum">
        {planFeatures(plan).map((feature) => (
          <li key={feature} className="flex items-center gap-2">
            <Check size={14} aria-hidden="true" className="shrink-0 text-accent-2" />
            {feature}
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-1 [&>button]:w-full">{action}</div>
    </div>
  );
}

function CurrentPlanButton() {
  return (
    <Button variant="outline" disabled>
      Plano atual
    </Button>
  );
}

function FreePlans({
  checkoutPlan,
  shake,
  onUpgrade,
}: {
  checkoutPlan: "hobby" | "pro" | null;
  shake: Shake;
  onUpgrade: (target: "hobby" | "pro", interval: BillingInterval) => void;
}) {
  const [interval, setInterval] = useState<BillingInterval>("month");
  const busy = checkoutPlan !== null;
  const upgradeButton = (target: "hobby" | "pro") => (
    <Button
      variant={target === "pro" ? "primary" : "outline"}
      disabled={busy}
      className={shake[target].className}
      onAnimationEnd={shake[target].end}
      onClick={() => onUpgrade(target, interval)}
    >
      <BusyContent busy={checkoutPlan === target}>
        Fazer upgrade para {PLAN_LABEL[target]}
      </BusyContent>
    </Button>
  );
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h2 className="text-sm font-medium text-muted">Planos</h2>
          <p className="text-xs text-muted">Cada plano cobre uma organização.</p>
        </div>
        <IntervalSwitch interval={interval} onChange={setInterval} />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <PlanCard plan="free" current interval={interval} action={<CurrentPlanButton />} />
        <PlanCard
          plan="hobby"
          current={false}
          interval={interval}
          action={upgradeButton("hobby")}
        />
        <PlanCard plan="pro" current={false} interval={interval} action={upgradeButton("pro")} />
      </div>
    </section>
  );
}

/** A plan changes in the subscription portal, never through a second checkout (that would be a second subscription). */
function ChangePlanDialog({
  open,
  onOpenChange,
  snapshot,
  onPortal,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  snapshot: PlanActionSnapshot;
  onPortal: () => void;
}) {
  const currentInterval = snapshot.interval ?? "month";
  const [interval, setInterval] = useState<BillingInterval>(currentInterval);
  const currentRank = PLAN_ORDER.findIndex((plan) => plan === snapshot.plan);
  const toPortal = () => {
    onOpenChange(false);
    onPortal();
  };
  const moveTo = (plan: SellablePlan) => {
    const up = PLAN_ORDER.indexOf(plan) > currentRank;
    return (
      <Button variant={up && plan === "pro" ? "primary" : "outline"} onClick={toPortal}>
        {up ? "Fazer upgrade para" : "Mudar para"} {PLAN_LABEL[plan]}
      </Button>
    );
  };
  // Yearly is its own Polar product, so moving to it is a plan change.
  const ownCard = () =>
    interval === currentInterval ? (
      <CurrentPlanButton />
    ) : (
      <Button variant="primary" onClick={toPortal}>
        Mudar para {interval === "year" ? "anual" : "mensal"}
      </Button>
    );
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Alterar plano" size="xl" bare>
      <div className="flex flex-col gap-4 max-sm:px-5 max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <DialogTitle>Alterar plano</DialogTitle>
          <div className="flex items-center gap-3">
            <IntervalSwitch interval={interval} onChange={setInterval} />
            <DialogClose className="-mr-1.5" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {PLAN_ORDER.map((plan) => (
            <PlanCard
              key={plan}
              plan={plan}
              current={plan === snapshot.plan}
              interval={interval}
              action={plan === snapshot.plan ? ownCard() : moveTo(plan)}
            />
          ))}
        </div>
        <p className="text-xs text-pretty text-muted">
          Mudar para um plano menor não exclui nada. Acima dos limites do novo plano, você não
          consegue adicionar mais até liberar espaço, organizações extras viram somente leitura e
          domínios extras param depois de 30 dias. Alterações de plano abrem no portal de
          assinatura.
        </p>
      </div>
    </Dialog>
  );
}

function planName(snapshot: PlanActionSnapshot): string {
  return snapshot.tier === "enterprise" ? "Enterprise" : PLAN_LABEL[snapshot.plan];
}

function CancelScheduledNotice({ name, periodEnd }: { name: string; periodEnd: number }) {
  return (
    // Ink, not a caution colour: --butter is under AA as text on cream.
    <p className="text-sm text-text">
      Seu plano {name} está programado para cancelar em {shortDate(periodEnd)}. Os recursos pagos
      continuam disponíveis até lá.
    </p>
  );
}

function ConfirmingPaymentNotice() {
  return (
    <p className="text-sm text-muted">
      Ainda confirmando seu pagamento. Seu plano deve ativar em breve: atualize em um instante.
    </p>
  );
}

function PlanStatusNotes({ snapshot, inset }: { snapshot: PlanActionSnapshot; inset?: boolean }) {
  const reduced = useReducedMotion();
  const grow = reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, height: 0 },
        animate: { opacity: 1, height: "auto" as const },
        exit: { opacity: 0, height: 0 },
      };
  const pad = inset ? "px-4 py-3" : "";
  const { plan, comped, cancelAtPeriodEnd, periodEnd, confirmTimedOut } = snapshot;
  return (
    <LazyMotion features={domAnimation}>
      <AnimatePresence initial={false}>
        {showsCancelNotice(cancelAtPeriodEnd, periodEnd, comped) && (
          <m.div key="cancel" {...grow} transition={{ duration: 0.2 }} className="overflow-hidden">
            <div className={pad}>
              <CancelScheduledNotice name={planName(snapshot)} periodEnd={periodEnd} />
            </div>
          </m.div>
        )}
        {showsConfirmingNotice(confirmTimedOut, plan) && (
          <m.div
            key="confirming"
            {...grow}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className={pad}>
              <ConfirmingPaymentNotice />
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </LazyMotion>
  );
}

/** No billing account, so the portal cannot open (#85). Thanking a subscription with no customer id for a gift would be false (#81). */
function NoBillingAccountNote({ name, comped }: { name: string; comped: boolean }) {
  return (
    <p className="px-4 py-3 text-sm text-pretty text-muted">
      {comped
        ? // Not "nothing to pay": a comp grants the plan and says nothing about a
          // subscription still charging. Only support can see both.
          `Você tem o ${name} grátis, com nossos agradecimentos. Não há conta de cobrança vinculada, então o portal de assinatura não pode abrir. Envie um e-mail ao suporte se quiser mudar algo.`
        : "Nenhuma conta de cobrança está vinculada a este plano, então o portal de assinatura não pode abrir. Envie um e-mail ao suporte e nós a vinculamos."}
    </p>
  );
}

const MONTH_DAY = new Intl.DateTimeFormat("pt-BR", { month: "short", day: "numeric" });

function renewalLine(snapshot: PlanActionSnapshot): string | null {
  // Enterprise is priced by hand: the plan's list price would be a wrong figure.
  if (!snapshot.hasBillingAccount || snapshot.comped || snapshot.tier === "enterprise") return null;
  if (snapshot.plan !== "hobby" && snapshot.plan !== "pro") return null;
  const price =
    snapshot.interval === "year"
      ? `${PLAN_PRICES_YEARLY[snapshot.plan]} por mês, cobrado anualmente`
      : `${PLAN_PRICES[snapshot.plan]} por mês`;
  if (snapshot.cancelAtPeriodEnd || snapshot.periodEnd == null) return price;
  return `${price}, renova em ${MONTH_DAY.format(new Date(snapshot.periodEnd))}`;
}

function canCancel(snapshot: PlanActionSnapshot): boolean {
  return canChangePlan(snapshot) && !snapshot.cancelAtPeriodEnd;
}

/** Not for a comp, which would still outrank whatever it changed to. */
function canChangePlan(snapshot: PlanActionSnapshot): boolean {
  return snapshot.hasBillingAccount && !snapshot.comped && snapshot.tier !== "enterprise";
}

function coversLine(ownedOrgLimit: number): string {
  return ownedOrgLimit > 1
    ? `Cobre até ${ownedOrgLimit} organizações suas.`
    : "Cobre uma organização.";
}

function PaidPlan({
  snapshot,
  usage,
  onChangePlan,
  onPortal,
}: {
  snapshot: PlanActionSnapshot;
  usage: UsageSnapshot;
  onChangePlan: () => void;
  onPortal: () => void;
}) {
  const renewal = renewalLine(snapshot);
  return (
    <SettingsGroup>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4">
        <div className="min-w-0">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-base font-semibold">{planName(snapshot)}</span>
            {renewal && <span className="text-sm text-muted tnum">{renewal}</span>}
          </p>
          <p className="mt-0.5 text-xs text-muted">{coversLine(usage.ownedOrgLimit)}</p>
        </div>
        {canChangePlan(snapshot) && (
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={onChangePlan}>
              Alterar plano
            </Button>
            {canCancel(snapshot) && (
              <Tooltip content="Cancela no portal de assinatura. Os recursos pagos ficam até o período terminar.">
                <span className="inline-flex">
                  <Button variant="ghost" disabled={snapshot.showPortalOverlay} onClick={onPortal}>
                    Cancelar
                  </Button>
                </span>
              </Tooltip>
            )}
          </div>
        )}
      </div>
      <PlanStatusNotes snapshot={snapshot} inset />
      {!snapshot.hasBillingAccount && (
        <NoBillingAccountNote name={planName(snapshot)} comped={snapshot.comped} />
      )}
      <UsageInPlan usage={usage} />
      {snapshot.tier === "enterprise" && <EnterpriseTerms limits={snapshot.limits} />}
    </SettingsGroup>
  );
}

function PaymentGroups({
  snapshot,
  commands,
  details,
}: {
  snapshot: PlanActionSnapshot;
  commands: PlanActionCommands;
  details: BillingDetails | undefined;
}) {
  if (!snapshot.hasBillingAccount) return null;
  const portalButton = (label: string) => (
    <Button
      variant="outline"
      size="sm"
      disabled={snapshot.showPortalOverlay}
      className={commands.shake.portal.className}
      onAnimationEnd={commands.shake.portal.end}
      onClick={commands.onPortal}
    >
      <BusyContent busy={snapshot.showPortalOverlay}>{label}</BusyContent>
    </Button>
  );
  const card = details?.card;
  return (
    <>
      <SettingsGroup title="Pagamento">
        <SettingsRow
          label="Cartão"
          hint={card ? undefined : "Guardado pela Polar, nosso provedor de pagamento."}
        >
          {card && <CardFace card={card} />}
          {portalButton("Atualizar")}
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title="Faturas">
        {details?.invoices.map((invoice) => (
          <InvoiceRow key={invoice.id} invoice={invoice} />
        ))}
        {details?.invoices.length ? (
          <SettingsRow label="Faturas e recibos antigos" hint="No portal de assinatura.">
            {portalButton("Ver faturas")}
          </SettingsRow>
        ) : (
          <SettingsRow label="Todas as faturas e recibos" hint="No portal de assinatura, em PDF.">
            {portalButton("Ver faturas")}
          </SettingsRow>
        )}
      </SettingsGroup>
    </>
  );
}

const CARD_BRANDS = new Map([
  ["amex", "American Express"],
  ["diners", "Diners Club"],
  ["jcb", "JCB"],
  ["unionpay", "UnionPay"],
]);

/** The brand as a word, not a logo: the CSP allows no remote image. */
function CardFace({ card }: { card: PaymentCard }) {
  const brand =
    CARD_BRANDS.get(card.brand) ?? card.brand.charAt(0).toUpperCase() + card.brand.slice(1);
  const mm = String(card.expMonth).padStart(2, "0");
  const yy = String(card.expYear).slice(-2);
  return (
    <span className="flex items-center gap-2 text-sm tnum">
      <span className="shrink-0 rounded-[5px] bg-surface-2 px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap">
        {brand}
      </span>
      Final {card.last4}, expira em {mm}/{yy}
    </span>
  );
}

const INVOICE_STATUS = {
  paid: { label: "Paga", dot: "bg-accent-2" },
  open: { label: "Aberta", dot: "bg-butter" },
  refunded: { label: "Reembolsada", dot: "bg-muted" },
  credit: { label: "Crédito", dot: "bg-muted" },
} satisfies Record<Invoice["status"], { label: string; dot: string }>;

function InvoiceRow({ invoice }: { invoice: Invoice }) {
  const status = INVOICE_STATUS[invoice.status];
  return (
    <div className="grid min-h-11 grid-cols-[1fr_auto_2rem] items-center gap-x-4 px-4 py-2 text-sm sm:grid-cols-[1fr_5rem_5rem_5rem_2rem]">
      <span className="tnum whitespace-nowrap">{shortDate(invoice.date)}</span>
      <span className="text-muted max-sm:hidden">
        {invoice.plan ? PLAN_LABEL[invoice.plan] : ""}
      </span>
      <span className="text-right tnum">{formatMoney(invoice.amountCents, invoice.currency)}</span>
      <span className="inline-flex items-center gap-1.5 text-xs max-sm:hidden">
        <span aria-hidden className={cn("size-1.5 rounded-full", status.dot)} />
        {status.label}
      </span>
      {invoice.pdfUrl ? (
        <Tooltip content="Baixar PDF">
          <a
            href={invoice.pdfUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`Baixar a fatura de ${shortDate(invoice.date)}`}
            className="grid size-8 place-items-center rounded-md text-muted transition-colors [@media(hover:hover)]:hover:bg-surface-2 [@media(hover:hover)]:hover:text-text"
          >
            <Download size={15} aria-hidden />
          </a>
        </Tooltip>
      ) : (
        <span />
      )}
    </div>
  );
}

function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(cents / 100);
}

function UsageRow({
  label,
  hint,
  count,
  limit,
  children,
}: {
  label: string;
  hint?: string;
  count: number;
  limit: number;
  children?: ReactNode;
}) {
  const over = count > limit;
  const share = limit > 0 ? Math.min(1, count / limit) : 1;
  return (
    <div className="px-4 py-3">
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 sm:grid-cols-[13rem_1fr_9rem]">
        <p className="text-sm">
          {label}
          {hint && <span className="text-xs text-muted"> · {hint}</span>}
        </p>
        <div
          aria-hidden="true"
          className="col-span-2 row-start-2 h-1.5 overflow-hidden rounded-full bg-surface-2 sm:col-span-1 sm:row-start-auto"
        >
          <div
            className={cn("h-full rounded-full", over ? "bg-danger" : "bg-accent")}
            style={{ width: `${Math.max(2, share * 100)}%` }}
          />
        </div>
        <p className="text-right text-sm tnum">
          <span className={cn("font-semibold", over && "text-danger")}>{exactCount(count)}</span>{" "}
          <span className="text-muted">de {exactCount(limit)}</span>
        </p>
      </div>
      {children}
    </div>
  );
}

function ClickUsageRow({ usage }: { usage: ClickUsage }) {
  const level = clickUsageLevel(usage.clicks, usage.limit);
  const now = Date.now();
  return (
    <UsageRow
      label="Cliques contados"
      hint={`reinicia em ${resetDay(now)}`}
      count={usage.clicks}
      limit={usage.limit}
    >
      {level !== "under" && (
        <p className="mt-2 max-w-prose text-sm text-pretty">
          {level === "reached" && <span className="font-semibold">Limite atingido. </span>}
          {level === "reached" ? reachedSentence(usage.limit, now) : nearSentence(usage.limit, now)}
        </p>
      )}
    </UsageRow>
  );
}

function UsageRowsSkeleton() {
  return (
    <>
      {[24, 28, 20, 40].map((w) => (
        <div key={w} className="flex h-11 items-center px-4">
          <Skeleton className="h-3.5" style={{ width: `${w * 0.25}rem` }} />
        </div>
      ))}
    </>
  );
}

function UsageRows({ snapshot, limits }: { snapshot: UsageSnapshot; limits: PlanLimits }) {
  if (snapshot.loading) return <UsageRowsSkeleton />;
  return (
    <>
      <UsageRow label="Links" count={snapshot.linkQuotaCount ?? 0} limit={limits.links} />
      <UsageRow label="Membros" count={snapshot.memberCount} limit={limits.members} />
      {(limits.domains > 0 || snapshot.domainCount > 0) && (
        <UsageRow
          label="Domínios personalizados"
          count={snapshot.domainCount}
          limit={limits.domains}
        />
      )}
      {snapshot.clickUsage && <ClickUsageRow usage={snapshot.clickUsage} />}
    </>
  );
}

function EnterpriseTerms({ limits }: { limits: PlanLimits }) {
  return (
    <>
      <SettingsRow label="Histórico de estatísticas">
        <span className="text-sm tnum">{limits.analyticsDays} dias</span>
      </SettingsRow>
      <SettingsRow label="Logotipo e cores no QR">
        <span className="text-sm">{limits.qrCustom ? "Sim" : "Não"}</span>
      </SettingsRow>
      <SettingsRow label="Alterar seus limites">
        {ELILINK_SITE ? (
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=Limites Enterprise`}
            className="text-sm text-accent hover:underline"
          >
            Fale conosco
          </a>
        ) : (
          <span className="text-sm text-muted">Pergunte ao administrador desta instância</span>
        )}
      </SettingsRow>
    </>
  );
}

function showsOrgs(usage: UsageSnapshot): boolean {
  return usage.ownedOrgLimit > 1 || usage.ownedOrgs > usage.ownedOrgLimit;
}

function UsageInPlan({ usage }: { usage: UsageSnapshot }) {
  if (!usage.org) return null;
  return (
    <>
      <UsageRows snapshot={usage} limits={usage.org.limits} />
      {showsOrgs(usage) && (
        <UsageRow label="Organizações" count={usage.ownedOrgs} limit={usage.ownedOrgLimit} />
      )}
    </>
  );
}

function UsageGroup({ snapshot }: { snapshot: UsageSnapshot }) {
  if (!snapshot.org) return null;
  const limits = snapshot.org.limits;
  return (
    <SettingsGroup title="Uso" hint={snapshot.org.name}>
      <UsageRows snapshot={snapshot} limits={limits} />
      {showsOrgs(snapshot) && (
        <UsageRow
          label="Organizações suas"
          count={snapshot.ownedOrgs}
          limit={snapshot.ownedOrgLimit}
        />
      )}
    </SettingsGroup>
  );
}

function BillingOverlay({ show, message }: { show: boolean; message: string }) {
  if (!show) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <m.div
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
      />
      <m.div
        role="status"
        className="relative z-10 flex flex-col items-center gap-4 rounded-xl bg-surface p-8 text-center smooth-shadow-ring-2xl"
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
      >
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-accent" />
        <p className="font-bold">{message}</p>
      </m.div>
    </div>
  );
}

function CelebrationOverlay({
  show,
  plan,
  onDismiss,
  onFirstLink,
}: {
  show: boolean;
  plan: OrgPlan;
  onDismiss: () => void;
  onFirstLink?: () => void;
}) {
  return (
    <AnimatePresence>
      {show && (
        <m.div
          className="fixed inset-0 z-50 flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {/* The backdrop is the dismiss control, beside the card, not around it: a role="button" wrapper answered Enter and Space,
             so a key press on the card's button closed the overlay. */}
          <button
            type="button"
            aria-label="Dispensar comemoração"
            className="fixed inset-0 cursor-pointer bg-black/55 backdrop-blur-[2px]"
            onClick={onDismiss}
          />
          <m.div
            className="relative z-10 flex flex-col items-center gap-4 rounded-xl border border-accent/30 bg-surface p-10 text-center shadow-2xl"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
          >
            <span aria-hidden="true" className="text-5xl">
              🎉
            </span>
            <p className="text-xl font-bold text-accent">Você está no {PLAN_LABEL[plan]}.</p>
            {onFirstLink ? (
              <Button variant="primary" onClick={onFirstLink}>
                Encurte seu primeiro link
              </Button>
            ) : (
              <p className="text-sm text-muted">
                Agora você tem acesso a todos os recursos do {PLAN_LABEL[plan]}.
              </p>
            )}
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}

function useCelebration() {
  const [showCelebration, setShowCelebration] = useState(false);
  const celebrate = useCallback(() => {
    setShowCelebration(true);
    const colors = ["#f0916a", "#8fd0a4", "#ff9db0", "#f0c66d", "#8fc7e8"];
    for (const angle of [60, 120]) {
      void confetti({
        particleCount: 40,
        angle,
        spread: 70,
        startVelocity: 50,
        origin: { x: angle === 60 ? 0 : 1, y: 0.75 },
        colors,
        disableForReducedMotion: true,
      });
    }
    setTimeout(() => setShowCelebration(false), 4000);
  }, []);
  return { showCelebration, setShowCelebration, celebrate };
}

/** Once only, and only for a free account: re-running would open checkout again behind the person's back. */
function useAutoUpgradeFromUrl(
  user: { plan: OrgPlan } | undefined,
  onUpgrade: (target: "hobby" | "pro", interval: BillingInterval) => void,
) {
  const done = useRef(false);
  const upgrade = useRef(onUpgrade);
  useEffect(() => {
    upgrade.current = onUpgrade;
  });
  useEffect(() => {
    if (!user || done.current) return;
    done.current = true;
    upgradeIfFree(user.plan, takeUpgradeRequest(), upgrade.current);
  }, [user]);
}

function upgradeIfFree(
  plan: OrgPlan,
  request: ReturnType<typeof takeUpgradeRequest>,
  onUpgrade: (target: "hobby" | "pro", interval: BillingInterval) => void,
) {
  if (request && plan === "free") onUpgrade(request.target, request.interval);
}

function takeUpgradeRequest(): { target: "hobby" | "pro"; interval: BillingInterval } | null {
  const url = new URL(window.location.href);
  const target = url.searchParams.get("plan");
  const interval = url.searchParams.get("interval") === "year" ? "year" : "month";
  if (target !== "hobby" && target !== "pro") return null;
  url.searchParams.delete("plan");
  url.searchParams.delete("interval");
  window.history.replaceState({}, "", url.toString());
  return { target, interval };
}

function useCheckoutFlow() {
  const currentUser = useCurrentUser();
  const checkout = useCheckout();
  const portal = usePortal();
  const confirmCheckout = useConfirmCheckout();
  const toast = useToast();
  const shakeHobby = useShake();
  const shakePro = useShake();
  const shakePortal = useShake();
  const shake = useMemo(
    () => ({ hobby: shakeHobby, pro: shakePro, portal: shakePortal }),
    [shakeHobby, shakePro, shakePortal],
  );
  const qc = useQueryClient();

  const [checkoutPlan, setCheckoutPlan] = useState<"hobby" | "pro" | null>(null);
  const [showPortalOverlay, setShowPortalOverlay] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmTimedOut, setConfirmTimedOut] = useState(false);
  // Kept so onGaveUp can ask Polar about this exact checkout if the webhook never shows up.
  const [checkoutId, setCheckoutId] = useState<string | null>(null);
  const [portalSnapshot, setPortalSnapshot] = useState<string | null>(null);
  const { showCelebration, setShowCelebration, celebrate } = useCelebration();

  const handleUpgrade = async (target: "hobby" | "pro", interval: BillingInterval = "month") => {
    posthog.capture("checkout_started", { target_plan: target, interval });
    setCheckoutPlan(target);
    try {
      const data = await checkout.mutateAsync({ plan: target, interval });
      setTimeout(() => window.location.assign(data.url), 300);
    } catch (e) {
      setCheckoutPlan(null);
      shake[target].start();
      toast(errorMessage(e), "error");
    }
  };

  const handlePortal = async () => {
    posthog.capture("subscription_portal_opened");
    setShowPortalOverlay(true);
    try {
      const data = await portal.mutateAsync();
      // Remembered across the trip to Polar to tell whether the webhook has landed.
      // sessionStorage: nothing in memory survives the browser back button.
      sessionStorage.setItem(
        PORTAL_SNAPSHOT_KEY,
        billingSnapshot(portalState(currentUser.data?.user)),
      );
      setTimeout(() => window.location.assign(data.url), 800);
    } catch (e) {
      setShowPortalOverlay(false);
      shake.portal.start();
      toast(errorMessage(e), "error");
    }
  };

  // Reset overlay state when returning from Polar via bfcache.
  useEffect(() => {
    const handler = () => {
      setCheckoutPlan(null);
      setShowPortalOverlay(false);
      setConfirming(false);
      setConfirmTimedOut(false);
      setCheckoutId(null);
      setShowCelebration(false);
      // The portal sends nothing in the URL to notice, so without this bfcache restores the pre-visit state
      // (refetchOnWindowFocus is off for every query, src/app/main.tsx).
      void qc.refetchQueries({ queryKey: ["user"] });
      const before = sessionStorage.getItem(PORTAL_SNAPSHOT_KEY);
      if (before !== null) {
        sessionStorage.removeItem(PORTAL_SNAPSHOT_KEY);
        setPortalSnapshot(before);
      }
    };
    window.addEventListener("pageshow", handler);
    return () => window.removeEventListener("pageshow", handler);
  }, [qc, setShowCelebration]);

  const plan = currentUser.data?.user.plan ?? "free";
  const snapshot = billingSnapshot(portalState(currentUser.data?.user));

  useAwaitWebhook({
    waiting: portalSnapshot !== null,
    arrived: snapshot !== portalSnapshot,
    onArrived: () => setPortalSnapshot(null),
    onGaveUp: () => setPortalSnapshot(null),
  });

  useEffect(() => {
    const url = new URL(window.location.href);
    const id = url.searchParams.get("checkout_id");
    if (id) {
      setCheckoutPlan(null);
      setShowPortalOverlay(false);
      setConfirming(true);
      setCheckoutId(id);
      url.searchParams.delete("checkout_id");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  // If the webhook has not landed when the poll gives up, ask Polar directly (POST /billing/checkout/:id/confirm).
  useAwaitWebhook({
    waiting: confirming,
    arrived: plan !== "free",
    onArrived: () => {
      setConfirming(false);
      celebrate();
    },
    onGaveUp: async () => {
      const confirmed = checkoutId
        ? await confirmCheckout.mutateAsync(checkoutId).catch(() => null)
        : null;
      setConfirming(false);
      if (confirmed && confirmed.plan !== "free") {
        await qc.refetchQueries({ queryKey: ["user"] });
        celebrate();
        return;
      }
      setConfirmTimedOut(true);
    },
  });

  useAutoUpgradeFromUrl(
    currentUser.data?.user,
    (target, interval) => void handleUpgrade(target, interval),
  );

  return {
    plan,
    checkoutPlan,
    showPortalOverlay,
    showCelebration,
    confirming,
    confirmTimedOut,
    setShowCelebration,
    handleUpgrade,
    handlePortal,
    shake,
  };
}

function ownedOrgCount(orgs: { role: string }[] | undefined): number {
  return orgs?.filter((o) => o.role === "owner").length ?? 0;
}

function billingOverlayState(
  checkoutPlan: "hobby" | "pro" | null,
  showPortalOverlay: boolean,
  confirming: boolean,
) {
  return {
    show: checkoutPlan !== null || showPortalOverlay || confirming,
    message: confirming ? "Confirmando seu pagamento com a Polar…" : "Redirecionando para a Polar…",
  };
}

const FREE_TIER: AccountTier = "free";

const NO_ACCOUNT_YET = {
  hasBillingAccount: false,
  comped: false,
  tier: FREE_TIER,
  limits: PLAN_LIMITS.free,
  polarSubscriptionCancelAtPeriodEnd: false,
  polarSubscriptionCurrentPeriodEnd: null,
  polarSubscriptionInterval: null,
};

function useBillingAccount() {
  const currentUser = useCurrentUser();
  const { hasBillingAccount, comped, ...subscription } = currentUser.data?.user ?? NO_ACCOUNT_YET;
  return {
    isLoading: currentUser.isLoading,
    hasBillingAccount,
    comped,
    cancelAtPeriodEnd: subscription.polarSubscriptionCancelAtPeriodEnd,
    periodEnd: subscription.polarSubscriptionCurrentPeriodEnd,
    interval: subscription.polarSubscriptionInterval,
    ownedOrgs: ownedOrgCount(currentUser.data?.orgs),
    tier: subscription.tier,
    limits: subscription.limits,
  };
}

function itemCount(items: readonly unknown[] | undefined): number {
  return items?.length ?? 0;
}

function quotaCount(quota: { count: number } | undefined): number | undefined {
  return quota?.count;
}

function useBillingUsageSnapshot(
  plan: OrgPlan,
  ownedOrgs: number,
  ownedOrgLimit: number,
): UsageSnapshot {
  const { org } = useCurrentOrg();
  const orgId = org?.id ?? "";
  const { data: linkQuota, isPending: linksPending } = useLinkQuotaUsage(orgId);
  const { data: memberData, isPending: membersPending } = useMembers(orgId);
  const { data: domainData, isPending: domainsPending } = useDomains(orgId);
  const { data: clickUsage, isPending: clicksPending } = useClickUsage(orgId);
  return {
    plan,
    org,
    linkQuotaCount: quotaCount(linkQuota),
    clickUsage,
    memberCount: itemCount(memberData),
    domainCount: itemCount(domainData),
    ownedOrgs,
    ownedOrgLimit,
    loading: [linksPending, membersPending, domainsPending, clicksPending].includes(true),
  };
}

function firstLinkAction(
  usage: UsageSnapshot,
  dismiss: () => void,
  navigate: ReturnType<typeof useNavigate>,
): (() => void) | undefined {
  if (!shouldOfferFirstLink(usage.org, usage.linkQuotaCount)) return undefined;
  return () => {
    dismiss();
    void navigate({ to: "/dashboard" });
  };
}

function useBillingPageModel() {
  const account = useBillingAccount();
  const details = useBillingDetails(account.hasBillingAccount);
  const flow = useCheckoutFlow();
  const usage = useBillingUsageSnapshot(flow.plan, account.ownedOrgs, account.limits.orgs);
  const navigate = useNavigate();
  const dismissCelebration = () => flow.setShowCelebration(false);

  return {
    loading: account.isLoading || (account.hasBillingAccount && details.isPending),
    details: details.data,
    planActions: {
      snapshot: {
        plan: flow.plan,
        tier: account.tier,
        limits: account.limits,
        hasBillingAccount: account.hasBillingAccount,
        comped: account.comped,
        checkoutPlan: flow.checkoutPlan,
        showPortalOverlay: flow.showPortalOverlay,
        confirmTimedOut: flow.confirmTimedOut,
        cancelAtPeriodEnd: account.cancelAtPeriodEnd,
        periodEnd: account.periodEnd,
        interval: account.interval,
      },
      commands: {
        shake: flow.shake,
        onUpgrade: flow.handleUpgrade,
        onPortal: flow.handlePortal,
      },
    },
    usage,
    overlay: billingOverlayState(flow.checkoutPlan, flow.showPortalOverlay, flow.confirming),
    celebration: {
      show: flow.showCelebration,
      plan: flow.plan,
      onDismiss: dismissCelebration,
      onFirstLink: firstLinkAction(usage, dismissCelebration, navigate),
    },
  };
}

export function preloadAccount(qc: QueryClient) {
  const billed = qc.getQueryData(userQuery.queryKey)?.user.hasBillingAccount ?? false;
  return settle([billed ? qc.ensureQueryData(billingDetailsQuery(true)) : undefined]);
}

export function preload(qc: QueryClient, orgId: string) {
  return settle([
    qc.ensureQueryData(linkQuotaUsageQuery(orgId)),
    qc.ensureQueryData(membersQuery(orgId)),
    qc.ensureQueryData(domainsQuery(orgId)),
    qc.ensureQueryData(clickUsageQuery(orgId)),
  ]);
}

export function BillingPage() {
  const model = useBillingPageModel();
  useSavePendingQrStyle();
  const { data: current } = useCurrentUser();
  const [changingPlan, setChangingPlan] = useState(false);
  if (current?.user.plan === "unlimited" || (current && !current.user.billingConfigured))
    return <NotFound />;

  // The shell cache is not an authority for plan or billing: its free defaults made the paid page flash first.
  if (model.loading) return <BillingSkeleton plan={current?.user.plan} />;

  const { snapshot, commands } = model.planActions;
  const free = snapshot.plan === "free";

  return (
    <div className="w-full">
      <PageHeader
        title="Cobrança"
        sub={
          free ? "Você está no Free. Faça upgrade quando quiser, cancele quando quiser." : undefined
        }
      />
      <div className="flex flex-col gap-8">
        {free ? (
          <>
            <PlanStatusNotes snapshot={snapshot} />
            <UsageGroup snapshot={model.usage} />
            <FreePlans
              checkoutPlan={snapshot.checkoutPlan}
              shake={commands.shake}
              onUpgrade={commands.onUpgrade}
            />
            <EnterpriseNote />
          </>
        ) : (
          <>
            <PaidPlan
              snapshot={snapshot}
              usage={model.usage}
              onChangePlan={() => setChangingPlan(true)}
              onPortal={commands.onPortal}
            />
            <PaymentGroups snapshot={snapshot} commands={commands} details={model.details} />
            {canChangePlan(snapshot) && (
              <ChangePlanDialog
                open={changingPlan}
                onOpenChange={setChangingPlan}
                snapshot={snapshot}
                onPortal={commands.onPortal}
              />
            )}
          </>
        )}
      </div>

      <LazyMotion features={domAnimation}>
        <MotionConfig reducedMotion="user">
          <BillingOverlay {...model.overlay} />
          {/* No org means no quota query, so the count never arrives. Checking out from a landing CTA before an org exists is that case. */}
          <CelebrationOverlay {...model.celebration} />
        </MotionConfig>
      </LazyMotion>
    </div>
  );
}
