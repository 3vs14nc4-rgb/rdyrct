// fallow-ignore-file code-duplication -- pricing table rows share structural pattern
import type { ReactNode } from "react";
import { formatNumber } from "@/shared/format";
import { Link } from "@tanstack/react-router";
import { HrefLink } from "../lib/router-search";
import { EnterpriseNote } from "../components/enterprise-note";
import { SUPPORT_EMAIL } from "@/shared/support";
import { Check, ChevronDown } from "@/app/ui/icons";
import { LazyMotion, MotionConfig, domAnimation, m, useReducedMotion } from "motion/react";
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
} from "react";
import { useHydrated } from "../lib/hydrated";
import { useSeo } from "../lib/seo";
import { useMarketingScroll } from "../lib/marketing-scroll";
import { FaqJsonLd } from "../components/faq-json-ld";
import { MarketingLink } from "../components/marketing-link";
import { useAudience } from "../lib/audience";
import posthog from "../lib/posthog";
import { readConsent, useAnalyticsConsent } from "../lib/consent";
import { FUNNEL, landingContext } from "../lib/funnel";
import { trackCta } from "../lib/track-cta";
import {
  PLAN_LIMITS,
  PLAN_PRICES,
  PLAN_PRICES_YEARLY,
  YEARLY_DISCOUNT_LABEL,
} from "@/shared/types";
import { buttonClass } from "../ui/button-class";
import { Table, Th, Td } from "../ui/misc";
import { Footer, GITHUB_URL } from "../ui/footer";
import { HeroShortener } from "../components/hero-shortener";
import { HeroSignedIn } from "../components/hero-signed-in";
import { LandingHeader } from "../components/landing-header";
import { WebMcpMarketingTools } from "../components/webmcp-marketing-tools";
import {
  AnalyticsPillar,
  LinksPillar,
  Manifesto,
  QrPillar,
  TeamsAndCode,
} from "../components/landing-pillars";
import { FrameRow, SplitHeading } from "../components/marketing-kit";
import { AnonLinkBar } from "../components/anon-link-bar";
import { exactCount } from "@/shared/click-usage";
import { cn } from "../ui/cn";
import { hasWebGpu } from "../lib/webgpu";
import { ProductShowcase } from "../components/product-showcase";

// Decoration: if its chunk fails to load, the page goes on without it instead of the error screen.
const HeroBackdrop = lazy<ComponentType>(() =>
  import("../components/hero-gpu-effects")
    .then((module) => ({ default: module.HeroBackdrop }))
    .catch(() => ({ default: () => null })),
);

const faqs = [
  {
    q: "O plano gratuito é grátis mesmo?",
    a: `Sim: ${PLAN_LIMITS.free.links} links, ${PLAN_LIMITS.free.members} membros e ${PLAN_LIMITS.free.analyticsDays} dias de estatísticas de cliques, para sempre. Sem cartão de crédito. Links no domínio compartilhado ganham slugs aleatórios; escolher seu próprio slug precisa de um domínio personalizado (planos pagos).`,
  },
  {
    q: "Qual é a diferença entre Hobby e Pro?",
    a: `O Hobby (${PLAN_PRICES.hobby}/mês) coloca seu logotipo e suas cores nos códigos QR (os simples são grátis) e adiciona um domínio personalizado com seus próprios slugs, ${PLAN_LIMITS.hobby.links} links, ${PLAN_LIMITS.hobby.members} membros da equipe e estatísticas de ${PLAN_LIMITS.hobby.analyticsDays} dias para uma organização. O Pro (${PLAN_PRICES.pro}/mês) aumenta tudo: ${formatNumber(PLAN_LIMITS.pro.links)} links, ${PLAN_LIMITS.pro.members} membros da equipe, ${PLAN_LIMITS.pro.domains} domínios personalizados, estatísticas de ${PLAN_LIMITS.pro.analyticsDays} dias e suporte direto por e-mail. Cada plano cobre uma organização, e só o dono precisa de um plano pago. Precisa de várias organizações ou limites maiores? Envie um e-mail para ${SUPPORT_EMAIL} sobre o Enterprise. A cobrança anual economiza 10%.`,
  },
  {
    q: "O que acontece quando meus links recebem mais cliques do que meu plano conta?",
    a: `Eles continuam redirecionando, todos. Cada plano conta um número definido de cliques por mês para cada organização: ${exactCount(PLAN_LIMITS.free.trackedClicks)} no Free, ${exactCount(PLAN_LIMITS.hobby.trackedClicks)} no Hobby e ${exactCount(PLAN_LIMITS.pro.trackedClicks)} no Pro. Passando disso, o restante dos cliques do mês não é registrado nas suas estatísticas, e a contagem recomeça no dia 1º. O dono recebe um e-mail aos 80% e aos 100%.`,
  },
  {
    q: "Como o EliLink respeita a privacidade?",
    a: "As estatísticas de cliques guardam apenas país, origem, tipo de dispositivo e data e hora. Nunca um endereço IP, nunca uma localização precisa, e sem rastreamento entre sites.",
  },
  {
    q: "Posso rastrear campanhas?",
    a: "Sim. Marque links com o montador de UTM embutido, ou cole uma URL que já tenha parâmetros UTM, e o EliLink classifica campanhas, origens e mídias por cliques. A página de estatísticas também mostra tendências contra o período anterior, um mapa de calor de atividade e links que ficaram quietos, com janelas de 24 horas a um ano, dependendo do seu plano.",
  },
  {
    q: "Posso usar meu próprio domínio?",
    a: "Sim. Os planos pagos incluem domínios personalizados com TLS automático pela Cloudflare for SaaS: aponte seu DNS para nós e os links curtos entram no ar com a sua marca.",
  },
  {
    q: "Isto é um encurtador de URL grátis?",
    a: `Sim. O plano gratuito é um encurtador de links que funciona: ${PLAN_LIMITS.free.links} links curtos, rastreamento de cliques e um gerador de código QR grátis, sem cartão e sem relógio de teste. Os planos pagos adicionam links curtos com a sua marca no seu próprio domínio, slugs personalizados e um histórico de estatísticas mais longo.`,
  },
  {
    q: "Posso fazer um código QR com meu logotipo?",
    a: "Sim, em um plano pago. Em todos os planos, incluindo o gratuito, cada link curto tem um código QR: mude para onde ele vai depois de imprimir e veja quantos escaneamentos um cartaz, panfleto ou encarte de embalagem produziu. Se você só precisa de um código que nunca muda, nosso gerador de código QR é grátis e não precisa de conta: escolha o estilo dos pontos e dos cantos, defina as cores, solte um logotipo e baixe um PNG ou um SVG. Os códigos dele são fixos, então não podem ser editados nem contar escaneamentos.",
    aNode: (
      <>
        Sim, em um plano pago. Em todos os planos, incluindo o gratuito, cada link curto tem um
        código QR: mude para onde ele vai depois de imprimir e veja quantos escaneamentos um cartaz,
        panfleto ou encarte de embalagem produziu. Se você só precisa de um código que nunca muda,
        nosso{" "}
        <MarketingLink to="/qr-code-generator" className="text-accent hover:underline">
          gerador de código QR
        </MarketingLink>{" "}
        é grátis e não precisa de conta: escolha o estilo dos pontos e dos cantos, defina as cores,
        solte um logotipo e baixe um PNG ou um SVG. Os códigos dele são fixos, então não podem ser
        editados nem contar escaneamentos.
      </>
    ),
  },
  {
    q: "O que acontece se eu parar de pagar?",
    a: "Nada é excluído. Links em rdyr.cc continuam funcionando em todos os planos, incluindo o gratuito. Links no seu próprio domínio continuam funcionando por 30 dias e depois pausam até você fazer upgrade de novo. A página de preços tem a linha do tempo completa.",
  },
  {
    q: "Posso hospedar por conta própria?",
    a: "Sim. O EliLink é de código aberto e é implantado na sua própria conta Cloudflare. Não há limites de plano, e o suporte é por issues no GitHub, não por e-mail.",
  },
];

function Section({
  children,
  className = "py-16",
  id,
  onEnter,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
  onEnter?: () => void;
}) {
  return (
    <m.section
      id={id}
      initial={false}
      onViewportEnter={onEnter}
      viewport={{ once: true, margin: "-80px" }}
      className={className}
    >
      {children}
    </m.section>
  );
}

type Tier = "free" | "hobby" | "pro";

function Cell({ tier, children }: { tier?: Tier; children?: ReactNode }) {
  return (
    <Td className={tier === "pro" ? "border-x border-x-accent/25 bg-accent/5" : undefined}>
      {children}
    </Td>
  );
}

function YesCell({ tier }: { tier?: Tier }) {
  return (
    <Cell tier={tier}>
      <Check size={15} className="text-accent-2" />
    </Cell>
  );
}

function NoCell({ tier }: { tier?: Tier }) {
  return (
    <Cell tier={tier}>
      <span className="text-muted">Não</span>
    </Cell>
  );
}

/** Paid CTA: signed-in users go to /billing?plan=…; others sign up with /welcome?plan=… as `next`, so the intent survives the code. */
export function usePaidPlanTo() {
  // Through useAudience, as the header does: asking the server twice cost a round trip, and `authed` falls back to last time while in flight.
  const { authed } = useAudience();
  return (plan: "hobby" | "pro", interval: "month" | "year" = "month") => {
    const query = `plan=${plan}${interval === "year" ? "&interval=year" : ""}`;
    return authed ? `/billing?${query}` : `/signup?next=${encodeURIComponent(`/welcome?${query}`)}`;
  };
}

/** `layoutId` alone does not animate a plain conditional swap (no exit phase to measure), so one persistent pill tweens to the active button's rect. */
function BillingCycleToggle({
  interval,
  onChange,
}: {
  interval: "month" | "year";
  onChange: (next: "month" | "year") => void;
}) {
  const reduced = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Record<"month" | "year", HTMLButtonElement | null>>({
    month: null,
    year: null,
  });
  const [pillRect, setPillRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);

  useLayoutEffect(() => {
    const btn = buttonRefs.current[interval];
    const container = containerRef.current;
    if (!btn || !container) return;
    // Measure again whenever the buttons change size: offsets measured once went stale (min-h-11 below sm, the web font arriving).
    const measure = () =>
      setPillRect({
        left: btn.offsetLeft,
        top: btn.offsetTop,
        width: btn.offsetWidth,
        height: btn.offsetHeight,
      });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(btn);
    return () => observer.disconnect();
  }, [interval]);

  return (
    <LazyMotion features={domAnimation}>
      <div
        ref={containerRef}
        className="relative mx-auto mb-8 flex w-fit items-center gap-1 rounded-xl bg-surface-2 p-1 text-sm"
      >
        {pillRect && (
          <m.span
            className="smooth-shadow-ring-xs absolute rounded-lg bg-surface"
            initial={false}
            animate={pillRect}
            transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 35 }}
          />
        )}
        {(["month", "year"] as const).map((value) => (
          <button
            key={value}
            ref={(el) => {
              buttonRefs.current[value] = el;
            }}
            type="button"
            aria-pressed={interval === value}
            onClick={() => onChange(value)}
            className={cn(
              "relative min-h-11 rounded-lg px-3 py-1 font-medium transition-colors sm:min-h-0",
              interval === value ? "text-text" : "text-muted hover:text-text",
            )}
          >
            {value === "month" ? "Mensal" : `Anual · ${YEARLY_DISCOUNT_LABEL}`}
          </button>
        ))}
      </div>
    </LazyMotion>
  );
}

function planPrice(plan: "hobby" | "pro", interval: "month" | "year") {
  return interval === "year" ? `${PLAN_PRICES_YEARLY[plan]}/mês` : `${PLAN_PRICES[plan]}/mês`;
}

function PlanName({ name, highlight }: { name: string; highlight?: boolean }) {
  return (
    <p className="font-bold">
      {name}
      {highlight && (
        <span className="ml-2 rounded-full border border-accent/40 px-2 py-0.5 text-xs text-accent">
          Melhor custo-benefício
        </span>
      )}
    </p>
  );
}

function MobilePlanCard({
  name,
  tagline,
  price,
  sub,
  features,
  cta,
  highlight,
}: {
  name: string;
  tagline: string;
  price: string;
  sub: string;
  features: string[];
  cta: ReactNode;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <PlanName name={name} highlight={highlight} />
          <p className="text-xs text-muted">{tagline}</p>
        </div>
        <p className="tnum text-base font-bold">
          {price}
          {sub && <span className="block text-2xs font-normal text-muted">{sub}</span>}
        </p>
      </div>
      <ul className="my-4 flex flex-col gap-1.5">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-1.5 text-sm text-muted">
            <Check size={14} className="mt-0.5 shrink-0 text-accent-2" />
            {f}
          </li>
        ))}
      </ul>
      {cta}
    </div>
  );
}

function MobilePlans({
  paidTo,
  interval,
}: {
  paidTo: (p: "hobby" | "pro", interval: "month" | "year") => string;
  interval: "month" | "year";
}) {
  const yearly = interval === "year";
  const tiers = [
    {
      name: "Free",
      tagline: "Para projetos paralelos",
      price: "$0",
      sub: "",
      features: [
        `${PLAN_LIMITS.free.links} links`,
        `${PLAN_LIMITS.free.members} membros da equipe`,
        `estatísticas de cliques de ${PLAN_LIMITS.free.analyticsDays} dias`,
        `${formatNumber(PLAN_LIMITS.free.trackedClicks)} cliques contados por mês`,
        "Códigos QR",
        "Slugs aleatórios no domínio compartilhado",
      ],
      cta: (
        <Link
          to="/signup"
          onClick={() => trackCta("pricing_free")}
          className={buttonClass({ variant: "outline", size: "sm", className: "w-full" })}
        >
          Cadastre-se grátis
        </Link>
      ),
    },
    {
      name: "Hobby",
      tagline: "Para criadores e marcas solo",
      price: planPrice("hobby", interval),
      sub: yearly ? "cobrado anualmente" : "",
      features: [
        `${PLAN_LIMITS.hobby.links} links`,
        `${PLAN_LIMITS.hobby.members} membros da equipe`,
        `${PLAN_LIMITS.hobby.domains} domínio personalizado com seus próprios slugs`,
        "Códigos QR com seu logotipo e suas cores",
        `estatísticas de cliques de ${PLAN_LIMITS.hobby.analyticsDays} dias`,
        `${formatNumber(PLAN_LIMITS.hobby.trackedClicks)} cliques contados por mês`,
      ],
      cta: (
        <HrefLink
          href={paidTo("hobby", interval)}
          onClick={() => trackCta("pricing_hobby")}
          className={buttonClass({ variant: "outline", size: "sm", className: "w-full" })}
        >
          Começar com Hobby
        </HrefLink>
      ),
    },
    {
      name: "Pro",
      tagline: "Para marcas e equipes em crescimento",
      price: planPrice("pro", interval),
      sub: yearly ? "cobrado anualmente" : "",
      highlight: true,
      features: [
        `${formatNumber(PLAN_LIMITS.pro.links)} links`,
        `${PLAN_LIMITS.pro.members} membros da equipe`,
        `${PLAN_LIMITS.pro.domains} domínios personalizados`,
        `estatísticas de cliques de ${PLAN_LIMITS.pro.analyticsDays} dias`,
        `${formatNumber(PLAN_LIMITS.pro.trackedClicks)} cliques contados por mês`,
        "Suporte direto por e-mail",
      ],
      cta: (
        <HrefLink
          href={paidTo("pro", interval)}
          onClick={() => trackCta("pricing_pro")}
          className={buttonClass({ variant: "primary", size: "sm", className: "w-full" })}
        >
          Começar com Pro
        </HrefLink>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4 sm:hidden">
      {tiers.map((tier) => (
        <MobilePlanCard key={tier.name} {...tier} />
      ))}
      <p className="text-center text-xs text-muted">
        Prefere sua própria infraestrutura? O EliLink é de código aberto:{" "}
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noreferrer"
          className="text-accent hover:underline"
        >
          hospede por conta própria
        </a>{" "}
        na sua conta Cloudflare, grátis, sem limites de plano.
      </p>
    </div>
  );
}

export function PricingSection({ phoneCards = true }: { phoneCards?: boolean }) {
  const paidTo = usePaidPlanTo();
  const [interval, setInterval] = useState<"month" | "year">("month");
  return (
    <Section
      id="pricing"
      className="scroll-mt-16 py-16"
      onEnter={() => posthog.capture(FUNNEL.pricingViewed)}
    >
      <BillingCycleToggle interval={interval} onChange={setInterval} />

      {phoneCards && <MobilePlans paidTo={paidTo} interval={interval} />}

      <PricingTable phoneCards={phoneCards} paidTo={paidTo} interval={interval} />
    </Section>
  );
}

function PricingTable({
  phoneCards,
  paidTo,
  interval,
}: {
  phoneCards: boolean;
  paidTo: ReturnType<typeof usePaidPlanTo>;
  interval: "month" | "year";
}) {
  const yearlyTag =
    interval === "year" ? (
      <span className="ml-1 text-2xs font-normal text-muted">anual</span>
    ) : null;
  return (
    <div className={phoneCards ? "hidden sm:block" : undefined}>
      <Table
        minWidth={phoneCards ? undefined : "min-w-2xl"}
        // tnum: the prices change width with the billing toggle otherwise.
        className="lit tnum rounded-3xl border border-border"
      >
        <thead>
          <tr>
            <Th></Th>
            <Th>
              Free
              <span className="mt-0.5 block normal-case tracking-normal text-muted">
                Para projetos paralelos
              </span>
            </Th>
            <Th>
              Hobby
              <span className="mt-0.5 block normal-case tracking-normal text-muted">
                Para criadores e marcas solo
              </span>
            </Th>
            <Th className="border-x border-x-accent/25 bg-accent/10">
              <span className="inline-flex items-center gap-2 text-accent">
                Pro
                <span className="rounded-full border border-accent/40 px-2 py-0.5 text-xs text-accent">
                  Melhor custo-benefício
                </span>
              </span>
              <span className="mt-0.5 block normal-case tracking-normal text-accent">
                Para marcas e equipes em crescimento
              </span>
            </Th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <Td className="font-bold">Preço</Td>
            <Td>$0</Td>
            <Td>
              <span className="text-base font-bold">{planPrice("hobby", interval)}</span>
              {yearlyTag}
            </Td>
            <Cell tier="pro">
              <span className="text-base font-bold text-accent">{planPrice("pro", interval)}</span>
              {yearlyTag}
              <span className="block text-xs font-normal text-muted">
                só o dono da organização paga
              </span>
            </Cell>
          </tr>
          <tr>
            <Td className="font-bold">Organizações</Td>
            <Td>{PLAN_LIMITS.free.orgs}</Td>
            <Td>{PLAN_LIMITS.hobby.orgs}</Td>
            <Cell tier="pro">{PLAN_LIMITS.pro.orgs}</Cell>
          </tr>
          <tr>
            <Td className="font-bold">Links</Td>
            <Td>{PLAN_LIMITS.free.links}</Td>
            <Td>{PLAN_LIMITS.hobby.links}</Td>
            <Cell tier="pro">{formatNumber(PLAN_LIMITS.pro.links)}</Cell>
          </tr>
          <tr>
            <Td className="font-bold">Slugs personalizados</Td>
            <Td className="text-muted">Só aleatórios</Td>
            <Td>No seu domínio</Td>
            <Cell tier="pro">Nos seus domínios</Cell>
          </tr>
          <tr>
            <Td className="font-bold">Membros da equipe</Td>
            <Td>{PLAN_LIMITS.free.members}</Td>
            <Td>{PLAN_LIMITS.hobby.members}</Td>
            <Cell tier="pro">{PLAN_LIMITS.pro.members}</Cell>
          </tr>
          <tr>
            <Td className="font-bold">Códigos QR</Td>
            <YesCell />
            <YesCell />
            <YesCell tier="pro" />
          </tr>
          <tr>
            <Td className="font-bold">Logotipo, cores e formas no QR</Td>
            <NoCell />
            <YesCell />
            <YesCell tier="pro" />
          </tr>
          <tr>
            <Td className="font-bold">Domínios personalizados</Td>
            <Td className="text-muted">Não</Td>
            <Td>{PLAN_LIMITS.hobby.domains}</Td>
            <Cell tier="pro">{PLAN_LIMITS.pro.domains}</Cell>
          </tr>
          <tr>
            <Td className="font-bold">Histórico de estatísticas</Td>
            <Td>{PLAN_LIMITS.free.analyticsDays} dias</Td>
            <Td>{PLAN_LIMITS.hobby.analyticsDays} dias</Td>
            <Cell tier="pro">{PLAN_LIMITS.pro.analyticsDays} dias</Cell>
          </tr>
          <tr>
            <Td className="font-bold">
              Cliques contados por mês
              <span className="block text-xs font-normal text-muted">
                os links continuam redirecionando acima disso
              </span>
            </Td>
            <Td>{formatNumber(PLAN_LIMITS.free.trackedClicks)}</Td>
            <Td>{formatNumber(PLAN_LIMITS.hobby.trackedClicks)}</Td>
            <Cell tier="pro">{formatNumber(PLAN_LIMITS.pro.trackedClicks)}</Cell>
          </tr>
          <tr>
            <Td className="font-bold">Suporte</Td>
            <Td>Issues no GitHub</Td>
            <Td>Issues no GitHub</Td>
            <Cell tier="pro">Suporte direto por e-mail</Cell>
          </tr>
          <tr>
            <Td />
            <Td>
              <Link
                to="/signup"
                onClick={() => trackCta("pricing_free")}
                className={buttonClass({ variant: "outline", size: "sm", className: "w-full" })}
              >
                Cadastre-se grátis
              </Link>
            </Td>
            <Td>
              <HrefLink
                href={paidTo("hobby", interval)}
                onClick={() => trackCta("pricing_hobby")}
                className={buttonClass({ variant: "outline", size: "sm", className: "w-full" })}
              >
                Começar com Hobby
              </HrefLink>
            </Td>
            <Cell tier="pro">
              <HrefLink
                href={paidTo("pro", interval)}
                onClick={() => trackCta("pricing_pro")}
                className={buttonClass({ variant: "primary", size: "sm", className: "w-full" })}
              >
                Começar com Pro
              </HrefLink>
            </Cell>
          </tr>
        </tbody>
      </Table>
      <EnterpriseNote className="mt-4 text-center" />
    </div>
  );
}

/** The icon set has no brand icons and the CSP forbids fetching one, so the path lives here. */
function GithubMark({ size = 17 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

const SELF_HOST_STEPS = [
  ["git clone", "https://github.com/baronunread/EliLink"],
  ["cd EliLink && bun install", ""],
  ["bun run", "setup"],
] as const;

const SELF_HOST_FACTS = [
  "Licença MIT, sem edição enterprise retida.",
  "Roda na sua própria conta Cloudflare.",
  "Você é o administrador da plataforma, então define seu próprio plano.",
];

function SelfHostSection() {
  return (
    <Section id="self-host" className="py-16 md:py-24">
      <div className="lit grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-3xl border border-border bg-surface md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-6 p-6 sm:p-10">
          <SplitHeading
            lead="Rode por conta própria."
            rest="O mesmo código, na sua própria conta."
          />
          <ul className="flex flex-col gap-2 text-muted">
            {SELF_HOST_FACTS.map((fact) => (
              <li key={fact} className="flex gap-2.5">
                <Check size={16} className="mt-1 shrink-0 text-accent-2" />
                {fact}
              </li>
            ))}
          </ul>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className={buttonClass({
              variant: "outline",
              className: "w-fit gap-2 rounded-full px-4",
            })}
          >
            <GithubMark size={16} />
            Leia o código-fonte no GitHub
          </a>
        </div>
        <SelfHostTerminal />
      </div>
    </Section>
  );
}

function SelfHostTerminal() {
  return (
    <div className="ink-band flex flex-col border-t border-border md:border-t-0 md:border-l">
      <div aria-hidden="true" className="flex gap-1.5 border-b border-border px-4 py-3">
        <span className="size-2.5 rounded-full bg-border" />
        <span className="size-2.5 rounded-full bg-border" />
        <span className="size-2.5 rounded-full bg-border" />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-7 sm:p-6 sm:text-sm">
        {SELF_HOST_STEPS.map(([command, arg]) => (
          <code
            key={command}
            className="block pl-[2ch] -indent-[2ch] whitespace-pre-wrap [overflow-wrap:anywhere] sm:whitespace-pre"
          >
            <span className="text-muted select-none">$ </span>
            {command}
            {arg && <span className="text-accent"> {arg}</span>}
          </code>
        ))}
      </pre>
      <p className="mt-auto border-t border-border px-5 py-4 text-sm text-muted sm:px-6">
        A configuração pede um domínio e seu e-mail e cria o resto. E-mail e cobrança estão no{" "}
        <a
          href={`${GITHUB_URL}#deploy-to-cloudflare-workers`}
          target="_blank"
          rel="noreferrer"
          className="text-accent hover:underline"
        >
          guia de configuração
        </a>
        .
      </p>
    </div>
  );
}

/** No hero picture: a globe blocked input for over two seconds in a third of phone loads.
 * Everything a crawler or link preview reads is plain prerendered HTML. */
function useLandingViewCapture(ready: boolean, authed: boolean) {
  const captured = useRef(false);
  const { ready: consentReady, accepted: analyticsConsent } = useAnalyticsConsent();
  useEffect(() => {
    if (!shouldCaptureLandingView(consentReady, ready, captured.current)) return;
    captured.current = true;
    posthog.capture(FUNNEL.landingViewed, landingContext());
  }, [ready, authed, consentReady, analyticsConsent]);
}

function HeroSection({ ctaTo, ctaLabel, authed, ready, name }: HeroProps) {
  const hydrated = useHydrated();
  const settled = hydrated && ready;
  useLandingViewCapture(ready, authed);

  return (
    <section
      data-hero
      // Until the session resolves, a cached customer's browser hides the anonymous pitch (styles.css) instead of flashing it.
      data-ssr={settled ? undefined : ""}
      // isolate: the backdrop's -z-10 stays behind this section's text but in front of the page.
      className="relative isolate flex flex-col items-center pt-14 pb-12 text-center md:pt-20 md:pb-16"
    >
      {hydrated && hasWebGpu() && (
        <Suspense>
          <HeroBackdrop />
        </Suspense>
      )}
      <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">
        O encurtador de links que responde a você.
      </h1>
      <p className="mt-5 max-w-xl text-base text-pretty text-muted sm:text-lg">
        Um encurtador de URL e gerador de código QR no seu próprio domínio. Código aberto, sem
        página de anúncio e sem guardar endereço IP.
      </p>

      <HeroCta ctaTo={ctaTo} ctaLabel={ctaLabel} hidden={authed} />

      <HeroCard authed={authed} name={name} />
    </section>
  );
}

function HeroCard({ authed, name }: { authed: boolean; name: string }) {
  return (
    <div
      data-hero-personalization
      className="relative z-10 mt-10 flex w-full justify-center md:mt-12"
    >
      {authed ? <HeroSignedIn name={name} /> : <HeroShortener />}
    </div>
  );
}

function HeroCta({
  ctaTo,
  ctaLabel,
  hidden,
}: {
  ctaTo: string;
  ctaLabel: string;
  hidden: boolean;
}) {
  if (hidden) return null;
  return (
    <div
      data-hero-personalization
      className="relative z-10 mt-8 flex flex-col items-center gap-3 sm:flex-row sm:gap-5"
    >
      <HrefLink
        href={ctaTo}
        onClick={() => trackCta("hero_primary")}
        className={buttonClass({ variant: "primary", className: "h-11 px-6 text-base" })}
      >
        {ctaLabel}
      </HrefLink>
      <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-muted">
        <li className="flex items-center gap-1.5">
          <Check size={14} className="text-accent-2" /> Plano gratuito para sempre
        </li>
        <li className="flex items-center gap-1.5">
          <Check size={14} className="text-accent-2" /> Sem cartão de crédito
        </li>
      </ul>
    </div>
  );
}

function shouldCaptureLandingView(consentReady: boolean, ready: boolean, captured: boolean) {
  return consentReady && ready && !captured && readConsent() === "accepted";
}

type HeroProps = {
  ctaTo: string;
  ctaLabel: string;
  authed: boolean;
  ready: boolean;
  name: string;
};

function AnalyticsAsk() {
  const { authed } = useAudience();
  return (
    <HrefLink
      href={authed ? "/analytics" : "/signup"}
      onClick={() => trackCta("analytics_preview")}
      className={buttonClass({ variant: "primary", className: "rounded-full px-4" })}
    >
      Veja isto nos seus próprios links
    </HrefLink>
  );
}

function QrAsk() {
  const { authed } = useAudience();
  return (
    <HrefLink
      href={authed ? "/links" : "/signup"}
      onClick={() => trackCta("qr_pillar")}
      className={buttonClass({ variant: "outline", className: "rounded-full px-4" })}
    >
      Faça um código QR que você pode editar
    </HrefLink>
  );
}

const PLAN_CHANGE_STEPS = [
  [
    "Dia 0",
    "Você faz downgrade",
    "Nada é excluído. Enviamos por e-mail o que está acima do novo plano.",
  ],
  ["Dia 23", "Um segundo e-mail", "Um lembrete uma semana antes de qualquer mudança."],
  [
    "Dia 30",
    "Links de domínio personalizado pausam",
    "Links no seu próprio domínio param até você fazer upgrade de novo, depois voltam na hora.",
  ],
  [
    "Sempre",
    "Links em rdyr.cc continuam funcionando",
    "Em todos os planos, pagos ou gratuitos, um código impresso com um link rdyr.cc continua funcionando.",
  ],
] as const;

export function PlanChangeSection() {
  return (
    <Section className="ink-band flex flex-col gap-10 rounded-3xl px-6 py-14 sm:px-10 md:py-20">
      <SplitHeading
        lead="Pare de pagar e nada é excluído."
        rest="O que acontece, em ordem, depois do downgrade."
      />
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PLAN_CHANGE_STEPS.map(([when, head, body], index) => (
          <li
            key={when}
            className={cn(
              "lit flex flex-col gap-1 rounded-2xl border border-border bg-surface p-5",
              index === PLAN_CHANGE_STEPS.length - 1 && "border-accent/50",
            )}
          >
            <span className="tnum text-sm font-bold text-accent">{when}</span>
            <p className="mt-1 font-bold">{head}</p>
            <p className="text-sm text-muted">{body}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function FaqSection() {
  return (
    <Section
      id="faq"
      className="grid scroll-mt-24 gap-8 py-16 md:grid-cols-[1fr_1.6fr] md:gap-12 md:py-24"
    >
      <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
        Perguntas frequentes
      </h2>
      <div className="flex flex-col border-b border-border">
        {faqs.map(({ q, a, aNode }) => (
          <details key={q} className="group border-t border-border">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-5 font-bold [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDown
                size={16}
                className="shrink-0 text-muted transition-transform group-open:rotate-180"
              />
            </summary>
            <p className="max-w-prose pb-4 text-sm text-muted">{aNode ?? a}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}

function FinalCtaSection({ ctaTo, ctaLabel }: { ctaTo: string; ctaLabel: string }) {
  return (
    <Section className="ink-band relative isolate mt-8 overflow-hidden rounded-3xl border border-border px-6 py-20 md:py-32">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(var(--border)_1px,transparent_1px)] bg-size-[14px_14px] mask-[radial-gradient(60%_70%_at_50%_45%,#000,transparent)]"
      />
      <div
        aria-hidden="true"
        className="landing-mesh absolute top-1/2 left-1/2 -z-10 h-80 w-160 max-w-full -translate-1/2 opacity-40"
      />
      <div className="flex flex-col items-center gap-6 text-center">
        <h2 className="text-metal max-w-3xl pb-1 text-4xl font-bold tracking-tight text-balance sm:text-6xl">
          Crie seu primeiro link curto.
        </h2>
        <p className="max-w-lg text-pretty text-muted">
          Leva um minuto no plano gratuito. Sem cartão de crédito.
        </p>
        <HrefLink
          href={ctaTo}
          onClick={() => trackCta("final_cta")}
          className={buttonClass({ variant: "primary", className: "h-11 px-6 text-base" })}
        >
          {ctaLabel}
        </HrefLink>
      </div>
    </Section>
  );
}

function PricingTierCard({
  name,
  price,
  sub,
  pitch,
  to,
  cta,
  variant,
  onClick,
  highlight,
}: {
  name: string;
  price: string;
  sub: string;
  pitch: string;
  to: string;
  cta: string;
  variant: "outline" | "primary";
  onClick: () => void;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 p-6",
        highlight &&
          "bg-[radial-gradient(70%_120px_at_50%_0,color-mix(in_oklab,var(--accent)_12%,transparent),transparent)]",
      )}
    >
      <div>
        <PlanName name={name} highlight={highlight} />
        <p className="tnum mt-2 text-4xl font-bold tracking-tight">
          {price}
          {sub && <span className="ml-1 text-2xs font-normal text-muted">{sub}</span>}
        </p>
        <p className="mt-1 text-sm text-muted">{pitch}</p>
      </div>
      <HrefLink
        href={to}
        onClick={onClick}
        className={buttonClass({ variant, size: "sm", className: "mt-auto w-full" })}
      >
        {cta}
      </HrefLink>
    </div>
  );
}

function PricingTeaser() {
  const paidTo = usePaidPlanTo();
  const [interval, setInterval] = useState<"month" | "year">("month");
  const yearly = interval === "year";
  const tiers = [
    {
      name: "Free",
      price: "$0",
      sub: "",
      pitch: `${PLAN_LIMITS.free.links} links, ${PLAN_LIMITS.free.members} membros, códigos QR e estatísticas de cliques de ${PLAN_LIMITS.free.analyticsDays} dias. Slugs no nosso domínio são sempre aleatórios.`,
      to: "/signup",
      cta: "Cadastre-se grátis",
      variant: "outline" as const,
      onClick: () => trackCta("pricing_free"),
    },
    {
      name: "Hobby",
      price: planPrice("hobby", interval),
      sub: yearly ? "cobrado anualmente" : "",
      pitch: `${PLAN_LIMITS.hobby.links} links, um domínio personalizado com seus próprios slugs, códigos QR com seu logotipo e cores, ${PLAN_LIMITS.hobby.members} membros da equipe e estatísticas de ${PLAN_LIMITS.hobby.analyticsDays} dias.`,
      to: paidTo("hobby", interval),
      cta: "Começar com Hobby",
      variant: "outline" as const,
      onClick: () => trackCta("pricing_hobby"),
    },
    {
      name: "Pro",
      price: planPrice("pro", interval),
      sub: yearly ? "cobrado anualmente" : "",
      pitch: `Tudo do Hobby, mais ${formatNumber(PLAN_LIMITS.pro.links)} links, ${PLAN_LIMITS.pro.domains} domínios personalizados, ${PLAN_LIMITS.pro.members} membros da equipe e estatísticas de ${PLAN_LIMITS.pro.analyticsDays} dias.`,
      to: paidTo("pro", interval),
      cta: "Começar com Pro",
      variant: "primary" as const,
      onClick: () => trackCta("pricing_pro"),
      highlight: true,
    },
  ];

  return (
    <Section
      id="pricing"
      className="scroll-mt-16 py-16"
      onEnter={() => posthog.capture(FUNNEL.pricingViewed)}
    >
      <div className="mb-8 text-center">
        <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">Preços</h2>
        <p className="mx-auto mt-3 max-w-xl text-sm text-muted">
          Comece grátis. Faça upgrade quando o plano ficar pequeno, ou{" "}
          <span className="whitespace-nowrap">hospede por conta própria</span> e não nos pague nada.
        </p>
      </div>

      <BillingCycleToggle interval={interval} onChange={setInterval} />

      <div className="lit grid grid-cols-1 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {tiers.map((tier) => (
          <PricingTierCard key={tier.name} {...tier} />
        ))}
      </div>

      <EnterpriseNote className="mt-6 text-center" />
      <p className="mt-2 text-center text-sm">
        <MarketingLink to="/pricing" className="text-accent hover:underline">
          Veja a comparação completa →
        </MarketingLink>
      </p>
    </Section>
  );
}

export function LandingPage() {
  const { authed, ready, name, ctaTo, ctaLabel } = useAudience();

  useSeo("/");

  useMarketingScroll();

  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation}>
        <div className="page-column">
          <FaqJsonLd faqs={faqs} />
          <WebMcpMarketingTools />
          <style>{`@keyframes cursorBlink { 50% { opacity: 0; } }`}</style>
          <a
            href="#main"
            className="sr-only rounded-md bg-surface px-3 py-2 text-sm focus:not-sr-only focus:absolute focus:top-3 focus:left-6 focus:z-50 focus:outline-2 focus:outline-accent"
          >
            Pular para o conteúdo
          </a>
          <LandingHeader authed={authed} />
          <main id="main">
            <HeroSection
              ctaTo={ctaTo}
              ctaLabel={ctaLabel}
              authed={authed}
              ready={ready}
              name={name}
            />
            <ProductShowcase />
            <div className="mb-16 border-x border-border/70">
              <Manifesto />
              <LinksPillar />
              <QrPillar ask={<QrAsk />} />
              <AnalyticsPillar ask={<AnalyticsAsk />} />
              <TeamsAndCode />
              <FrameRow />
            </div>
            <PricingTeaser />
            <SelfHostSection />
            <FaqSection />
            <FinalCtaSection ctaTo={ctaTo} ctaLabel={ctaLabel} />
          </main>

          <Footer featured />
          {!authed && <AnonLinkBar />}
        </div>
      </LazyMotion>
    </MotionConfig>
  );
}
