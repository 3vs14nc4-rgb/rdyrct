/** The public roadmap. Every planned item is a real open issue, linked.
 * No dates: a date turns a roadmap into a liability. */
import type { ComponentType, ReactNode } from "react";
import { ArrowUpRight, Check, Clock, Lightbulb } from "@/app/ui/icons";
import { useAudience } from "../lib/audience";
import { MarketingPage } from "../components/marketing-page";
import { FrameRow, SplitHeading } from "../components/marketing-kit";
import { GITHUB_URL } from "../ui/footer";
import { buttonClass } from "../ui/button-class";
import { HrefLink } from "../lib/router-search";
import { MarketingLink } from "../components/marketing-link";

type Item = { issue?: number; area: string; title: string; body?: ReactNode };

const NEXT: Item[] = [
  {
    issue: 77,
    area: "Links",
    title: "Links protegidos por senha e direcionados",
    body: "Proteja um link com senha, ou envie visitantes para destinos diferentes por país ou dispositivo.",
  },
  {
    issue: 458,
    area: "Links",
    title: "Links profundos",
    body: "No celular, abra o aplicativo do YouTube, Instagram ou Amazon em vez do site, ou seu próprio aplicativo.",
  },
  {
    issue: 133,
    area: "API",
    title: "Um documento OpenAPI",
    body: (
      <>
        Servido em <span className="font-mono">/openapi.json</span>, para um cliente se gerar
        sozinho em vez de ser escrito à mão.
      </>
    ),
  },
  {
    issue: 135,
    area: "API",
    title: "Limites de taxa e cotas por chave",
    body: "Os mesmos limites que seu plano tem hoje, contados por chave, para um script descontrolado não gastar o orçamento inteiro da organização.",
  },
  {
    issue: 136,
    area: "Agentes",
    title: "Um catálogo de API legível por máquina",
    body: (
      <>
        Servido em <span className="font-mono">/.well-known/api-catalog</span>, para um agente
        encontrar a API sem ninguém dizer onde procurar.
      </>
    ),
  },
  {
    issue: 138,
    area: "Agentes",
    title: "Um documento de registro para agentes",
    body: (
      <>
        <span className="font-mono">/auth.md</span> explica como um agente se cadastra sozinho para
        acesso à API, no formato que os agentes estão começando a esperar.
      </>
    ),
  },
];

const LATER: Item[] = [
  {
    issue: 254,
    area: "Estatísticas",
    title: "O período anterior, no gráfico",
    body: "Os últimos 30 dias desenhados sobre os 30 anteriores, para uma mudança aparecer sem conta.",
  },
  {
    issue: 256,
    area: "Estatísticas",
    title: "Seu primeiro clique, ao vivo",
    body: "Escaneie o código QR do seu novo link e veja o clique chegar.",
  },
  {
    issue: 259,
    area: "E-mail",
    title: "Um e-mail de primeiro clique e um resumo mensal",
    body: "Só para quem pedir.",
  },
  {
    issue: 326,
    area: "Ferramentas",
    title: "Um verificador de redirecionamento grátis",
    body: "Outra ferramenta que não precisa de conta, como o gerador de QR e o montador de UTM.",
  },
];

const SHIPPED: Item[] = [
  { area: "Links", title: "Links curtos com montador de UTM embutido, em todos os planos" },
  {
    area: "Links",
    title: "Domínios personalizados com TLS automático, e qualquer slug que você quiser (pago)",
  },
  { area: "Links", title: "Um segundo domínio curto, rdyr.cc, para novos links" },
  { area: "Links", title: "Encurtamento anônimo sem conta nenhuma" },
  {
    area: "Links",
    title:
      "Importar do Bitly, Short.io, Rebrandly ou Dub, mantendo cada slug, e a URL inteira em um domínio seu (pago)",
  },
  { area: "Links", title: "Exportar todos os links como CSV que a importação lê de volta" },
  { area: "Links", title: "Cliques em links criados sem conta, mostrados quando você se cadastra" },
  { area: "Ferramentas", title: "Um montador de UTM grátis, sem precisar de conta" },
  { area: "QR", title: "Códigos QR em todos os planos, com seu logotipo e cores nos pagos" },
  { area: "Estatísticas", title: "País, origem, dispositivo e campanha, nunca um endereço IP" },
  { area: "Equipes", title: "Organizações, funções e convites por e-mail de uso único" },
  {
    area: "API",
    title: "Chaves de API, uma API REST com escopo e um servidor MCP com login OAuth",
  },
  { area: "Autohospedagem", title: "Tudo, MIT, na sua própria conta Cloudflare" },
];

type Stage = {
  id: string;
  name: string;
  meaning: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  items: Item[];
};

const STAGES: Stage[] = [
  {
    id: "next",
    name: "A seguir",
    meaning: "Planejado, cada um uma issue aberta.",
    icon: Clock,
    items: NEXT,
  },
  {
    id: "later",
    name: "Depois",
    meaning: "Descrito, não iniciado.",
    icon: Lightbulb,
    items: LATER,
  },
  {
    id: "shipped",
    name: "Lançado",
    meaning: "No ar hoje, no plano gratuito, a menos que diga o contrário.",
    icon: Check,
    items: SHIPPED,
  },
];

function Area({ children }: { children: string }) {
  return (
    <span className="rounded-full border border-border/70 px-2 py-0.5 text-xs whitespace-nowrap text-muted">
      {children}
    </span>
  );
}

function IssueCard({ issue, area, title, body }: Item) {
  return (
    <a
      href={`${GITHUB_URL}/issues/${issue}`}
      target="_blank"
      rel="noreferrer"
      className="group flex flex-col gap-1.5 rounded-xl border border-border/70 bg-surface p-4 transition-colors hover:border-accent/50 focus-visible:border-accent/50"
    >
      <p className="font-bold text-pretty text-text">{title}</p>
      {body && <p className="text-sm text-pretty text-muted">{body}</p>}
      <p className="mt-1.5 flex items-center gap-2">
        <Area>{area}</Area>
        <span className="ml-auto flex items-center gap-0.5 font-mono text-xs text-muted transition-colors group-hover:text-accent">
          #{issue}
          <ArrowUpRight size={13} />
        </span>
      </p>
    </a>
  );
}

function ShippedRow({ area, title }: Item) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-surface px-4 py-3 text-sm">
      <Check size={15} className="mt-0.5 shrink-0 text-accent-2" />
      <span className="flex-1 text-pretty">{title}</span>
      <Area>{area}</Area>
    </div>
  );
}

function Column({ id: stageId, name, meaning, icon: Icon, items }: Stage) {
  const id = `stage-${stageId}`;
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col rounded-2xl border border-border/70 bg-surface-2"
    >
      <header className="border-b border-border/70 px-4 pt-4 pb-3">
        <h2 id={id} className="flex items-center gap-2 font-bold">
          <Icon size={17} className="text-accent" />
          {name}
          <span className="tnum rounded-full bg-surface px-2 text-xs font-normal text-muted">
            {items.length}
          </span>
        </h2>
        <p className="mt-1 text-sm text-muted">{meaning}</p>
      </header>
      <ul className="flex flex-col gap-2 p-2">
        {items.map((item) => (
          <li key={item.title}>
            {item.issue ? <IssueCard {...item} /> : <ShippedRow {...item} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RoadmapPage() {
  const { ctaTo, ctaLabel } = useAudience();

  return (
    <MarketingPage
      path="/roadmap"
      title="O que estamos construindo"
      intro="O EliLink é construído abertamente. Cada item planejado é uma issue que você pode ler, discutir ou enviar uma correção. Sem datas: uma pessoa mantém isto, então qualquer data seria um chute."
    >
      <div className="-mt-px mb-16 border-x border-border/70">
        <FrameRow className="p-4 sm:p-6">
          <div className="grid items-start gap-4 lg:grid-cols-3">
            {STAGES.map((stage) => (
              <Column key={stage.name} {...stage} />
            ))}
          </div>
        </FrameRow>
        <FrameRow className="flex flex-col gap-6 px-6 py-12 sm:px-10 md:flex-row md:items-end md:justify-between md:py-16">
          <div>
            <SplitHeading
              className="text-2xl sm:text-3xl"
              lead="Quer algo que não está aqui?"
              rest="Abra uma issue. A pessoa que escreve o código lê todas."
            />
            <p className="mt-4 text-sm text-muted">
              Ou comece pelos{" "}
              <MarketingLink to="/pricing" className="text-accent hover:underline">
                planos e preços
              </MarketingLink>
              .
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <a
              href={`${GITHUB_URL}/issues/new`}
              target="_blank"
              rel="noreferrer"
              className={buttonClass({ variant: "outline", className: "rounded-full px-4" })}
            >
              Abrir uma issue
            </a>
            <HrefLink
              href={ctaTo}
              className={buttonClass({ variant: "primary", className: "rounded-full px-4" })}
            >
              {ctaLabel}
            </HrefLink>
          </div>
        </FrameRow>
        <FrameRow />
      </div>
    </MarketingPage>
  );
}
