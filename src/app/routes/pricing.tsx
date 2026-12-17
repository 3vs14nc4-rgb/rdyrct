/** Standalone pricing page (#261). The full table lives in PricingSection (landing.tsx).
 * No self-host section: a buying page that argues for paying nothing argues against itself. */
import { useState } from "react";
import { formatNumber } from "@/shared/format";
import { Link } from "@tanstack/react-router";
import { MarketingPage } from "../components/marketing-page";
import { EnterpriseNote } from "../components/enterprise-note";
import { PlanChangeSection, PricingSection, usePaidPlanTo } from "./landing";
import { HrefLink } from "../lib/router-search";
import { trackCta } from "../lib/track-cta";
import { planFor, NEED_KEYS, type NeedKey, type Needs, type PlanFit } from "../lib/plan-finder";
import { PLAN_LIMITS, PLAN_PRICES, type StoredPlan } from "@/shared/types";
import { buttonClass } from "../ui/button-class";
import { Check } from "../ui/icons";
import { SplitHeading } from "../components/marketing-kit";
import { cn } from "../ui/cn";

const PLAN_NAMES = { free: "Free", hobby: "Hobby", pro: "Pro" } satisfies Record<
  StoredPlan,
  string
>;
const PRICE = { free: "$0", hobby: PLAN_PRICES.hobby, pro: PLAN_PRICES.pro } satisfies Record<
  StoredPlan,
  string
>;

const CARDS = [
  {
    plan: "free",
    who: "Para experimentar e para projetos paralelos",
    points: [
      `${PLAN_LIMITS.free.links} links`,
      `${PLAN_LIMITS.free.members} membros`,
      `${PLAN_LIMITS.free.analyticsDays} dias de estatísticas`,
      `${formatNumber(PLAN_LIMITS.free.trackedClicks)} cliques contados por mês`,
      "Um código QR para cada link",
      "API and MCP",
    ],
  },
  {
    plan: "hobby",
    who: "Para criadores e lojas pequenas",
    plus: "Tudo do Free, mais",
    points: [
      `${PLAN_LIMITS.hobby.links} links`,
      `${PLAN_LIMITS.hobby.members} membros`,
      "1 domínio personalizado, seus próprios slugs",
      `${PLAN_LIMITS.hobby.analyticsDays} dias de estatísticas`,
      `${formatNumber(PLAN_LIMITS.hobby.trackedClicks)} cliques contados por mês`,
      "Códigos QR com seu logotipo e suas cores",
    ],
  },
  {
    plan: "pro",
    who: "Para marcas e equipes em crescimento",
    plus: "Tudo do Hobby, mais",
    points: [
      `${formatNumber(PLAN_LIMITS.pro.links)} links`,
      `${PLAN_LIMITS.pro.members} membros`,
      `${PLAN_LIMITS.pro.domains} domínios personalizados`,
      "Um ano de estatísticas",
      `${formatNumber(PLAN_LIMITS.pro.trackedClicks)} cliques contados por mês`,
      "Suporte direto por e-mail",
    ],
  },
] as const;

function PlanCards({ match }: { match: StoredPlan | null }) {
  return (
    <div className="flex flex-col gap-4 pt-10">
      <div className="grid gap-4 md:grid-cols-3">
        {CARDS.map((card) => (
          <PlanCard
            key={card.plan}
            {...card}
            match={match === card.plan}
            primary={match ? match === card.plan : card.plan === "pro"}
          />
        ))}
      </div>
      <EnterpriseNote />
      <p className="max-w-prose text-sm text-muted">
        Free, Hobby e Pro incluem {PLAN_LIMITS.pro.orgs} organização cada. Os cliques são contados
        para cada organização ao longo do mês civil. Passando da contagem do seu plano, os links
        continuam redirecionando todos os visitantes; só a contagem para, até o dia 1º.
      </p>
    </div>
  );
}

function PlanCard({
  plan,
  who,
  points,
  plus,
  match,
  primary,
}: {
  plan: StoredPlan;
  who: string;
  points: readonly string[];
  plus?: string;
  match: boolean;
  primary: boolean;
}) {
  return (
    <div
      data-plan={plan}
      data-match={match}
      className={cn(
        "lit flex flex-col gap-4 rounded-3xl border border-border bg-surface p-6 transition-[box-shadow,transform] duration-300",
        match && "-translate-y-1 ring-2 ring-accent motion-reduce:translate-y-0",
      )}
    >
      <PlanHead plan={plan} match={match} />
      <PlanPrice plan={plan} />
      <p className="text-sm text-muted">{who}</p>
      {plus && <p className="-mb-2 text-xs text-muted">{plus}:</p>}
      <ul className="flex flex-col gap-1.5 text-sm">
        {points.map((point) => (
          <li key={point} className="flex items-center gap-2">
            <Check size={14} className="shrink-0 text-accent-2" /> {point}
          </li>
        ))}
      </ul>
      <PlanCta plan={plan} primary={primary} />
    </div>
  );
}

function PlanHead({ plan, match }: { plan: StoredPlan; match: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <p className="font-bold">{PLAN_NAMES[plan]}</p>
      {match && <span className="text-xs font-bold text-accent">Cabe no que você precisa</span>}
    </div>
  );
}

function PlanPrice({ plan }: { plan: StoredPlan }) {
  return (
    <p className="tnum text-4xl font-bold tracking-tight">
      {PRICE[plan]}
      {plan !== "free" && <span className="text-base font-normal text-muted"> por mês</span>}
    </p>
  );
}

function PlanCta({ plan, primary }: { plan: StoredPlan; primary: boolean }) {
  const paidTo = usePaidPlanTo();
  if (plan === "free")
    return (
      <Link
        to="/signup"
        onClick={() => trackCta("pricing_free")}
        className={buttonClass({
          variant: primary ? "primary" : "outline",
          className: "mt-auto w-full",
        })}
      >
        Cadastre-se grátis
      </Link>
    );
  const pro = plan === "pro";
  return (
    <HrefLink
      href={paidTo(plan)}
      onClick={() => trackCta(pro ? "pricing_pro" : "pricing_hobby")}
      className={buttonClass({
        variant: primary ? "primary" : "outline",
        className: "mt-auto w-full",
      })}
    >
      Começar com {PLAN_NAMES[plan]}
    </HrefLink>
  );
}

const RANGES = {
  links: { label: "Links", min: 0, max: 5000, log: true },
  members: { label: "Membros da equipe", min: 1, max: 40, log: false },
  domains: { label: "Domínios personalizados", min: 0, max: 10, log: false },
  analyticsDays: { label: "Dias de histórico de estatísticas", min: 1, max: 730, log: true },
  trackedClicks: { label: "Cliques por mês", min: 0, max: 1_000_000, log: true },
} satisfies Record<NeedKey, { label: string; min: number; max: number; log: boolean }>;
const STEPS = 1000;

function toValue(key: NeedKey, position: number): number {
  const { min, max, log } = RANGES[key];
  const f = position / STEPS;
  return Math.round(log ? Math.expm1(f * Math.log1p(max - min)) + min : min + f * (max - min));
}

function toPosition(key: NeedKey, value: number): number {
  const { min, max, log } = RANGES[key];
  const x = Math.min(Math.max(value, min), max);
  const f = log ? Math.log1p(x - min) / Math.log1p(max - min) : (x - min) / (max - min);
  return Math.round(f * STEPS);
}

const clamp = (key: NeedKey, value: number) =>
  Math.min(Math.max(value, RANGES[key].min), RANGES[key].max);

function NeedSlider({
  id,
  value,
  onChange,
}: {
  id: NeedKey;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5">
      <label htmlFor={`need-${id}`} className="text-sm font-medium">
        {RANGES[id].label}
      </label>
      <input
        type="number"
        inputMode="numeric"
        aria-label={`${RANGES[id].label}, número exato`}
        min={RANGES[id].min}
        max={RANGES[id].max}
        value={value}
        onChange={(e) => {
          const n = Number.parseInt(e.target.value, 10);
          if (!Number.isNaN(n)) onChange(clamp(id, n));
        }}
        className="tnum h-8 w-20 rounded-md border border-border bg-surface px-2 text-right text-sm font-bold"
      />
      <input
        id={`need-${id}`}
        type="range"
        min={0}
        max={STEPS}
        value={toPosition(id, value)}
        onChange={(e) => onChange(toValue(id, Number(e.target.value)))}
        className="col-span-2 w-full accent-accent"
      />
    </div>
  );
}

const NEED_WORDS = {
  links: (n) => `${formatNumber(n)} links`,
  members: (n) => `${n} membros`,
  domains: (n) => (n === 1 ? "um domínio personalizado" : `${n} domínios personalizados`),
  analyticsDays: (n) => `${formatNumber(n)} dias de histórico`,
  trackedClicks: (n) => `${formatNumber(n)} cliques por mês`,
} satisfies Record<NeedKey, (n: number) => string>;

function fitReason(fit: PlanFit): string {
  if (fit.over.length === 0) return "Tudo o que você escolheu cabe no plano gratuito.";
  const who = fit.below === "free" ? "o plano gratuito" : PLAN_NAMES[fit.below ?? "pro"];
  const parts = fit.over.map(({ key, need, limit }) =>
    key === "domains" && limit === 0
      ? `${NEED_WORDS.domains(need)} precisa de um plano pago`
      : `${NEED_WORDS[key](need)} passa dos ${formatNumber(limit)} de ${who}`,
  );
  const text = parts.join(", e ");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

function PlanFinder({
  needs,
  fit,
  onChange,
}: {
  needs: Needs;
  fit: PlanFit;
  onChange: (n: Needs) => void;
}) {
  return (
    <section className="flex flex-col gap-6 py-16">
      <div className="max-w-xl">
        <SplitHeading
          lead="Qual plano cabe?"
          rest="Mova os controles para o que você precisa. O plano que cobre acende acima."
        />
      </div>
      <div className="lit grid items-center gap-8 rounded-3xl border border-border bg-surface p-6 md:grid-cols-2">
        <div className="flex flex-col gap-5">
          {NEED_KEYS.map((key) => (
            <NeedSlider
              key={key}
              id={key}
              value={needs[key]}
              onChange={(value) => onChange({ ...needs, [key]: value })}
            />
          ))}
        </div>
        <div aria-live="polite" className="flex flex-col gap-2 rounded-2xl bg-surface-2 p-5">
          <p className="text-xs text-muted">Você precisa de</p>
          <p className="text-2xl font-bold tracking-tight">
            {fit.plan
              ? `${PLAN_NAMES[fit.plan]}, ${PRICE[fit.plan]}${fit.plan === "free" ? "" : " por mês"}`
              : "Mais que o Pro"}
          </p>
          <p className="text-sm text-muted">
            {fit.plan
              ? fitReason(fit)
              : "Isso passa do que o Pro cobre. Hospede o EliLink por conta própria na sua conta Cloudflare, ou escreva para suporte@primire.com.br."}
          </p>
        </div>
      </div>
    </section>
  );
}

export function PricingPage() {
  const [needs, setNeeds] = useState<Needs>({
    links: 120,
    members: 2,
    domains: 1,
    analyticsDays: 30,
    trackedClicks: 2_000,
  });
  const fit = planFor(needs);
  return (
    <MarketingPage
      path="/pricing"
      title={`Preços do encurtador de URL: grátis, ${PLAN_PRICES.hobby} ou ${PLAN_PRICES.pro} por mês`}
      intro={`Todo plano inclui ${PLAN_LIMITS.pro.orgs} organização. Só o dono paga, e todos que ele convidar trabalham no plano do dono.`}
    >
      <PlanCards match={fit.plan} />
      <PlanFinder needs={needs} fit={fit} onChange={setNeeds} />
      <div className="flex flex-col gap-2 pt-8">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Todos os limites, lado a lado
        </h2>
      </div>
      <PricingSection phoneCards={false} />
      <PlanChangeSection />
      <section className="flex flex-col items-start gap-4 border-t border-border py-16">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Comece grátis. Faça upgrade quando precisar do seu domínio.
        </h2>
        <Link
          to="/signup"
          onClick={() => trackCta("pricing_free")}
          className={buttonClass({ variant: "primary", className: "h-11 px-6 text-base" })}
        >
          Cadastre-se grátis
        </Link>
        <p className="text-xs text-muted">
          Sem cartão de crédito. Escolher um plano pago vai direto para a finalização depois do
          cadastro.
        </p>
        <p className="text-sm text-muted">
          Comparando ferramentas?{" "}
          <Link to="/compare" className="text-accent hover:underline">
            Veja como o EliLink se compara
          </Link>{" "}
          com Bitly, Rebrandly, Dub e Short.io.
        </p>
      </section>
    </MarketingPage>
  );
}
