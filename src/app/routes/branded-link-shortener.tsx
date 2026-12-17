/** Figures come from PLAN_LIMITS and PLAN_PRICES so they cannot drift from the plans. */
import { Link } from "@tanstack/react-router";
import { formatNumber } from "@/shared/format";
import { MarketingPage } from "../components/marketing-page";
import { EndBand, FrameSection, FramedSections } from "../components/marketing-kit";
import { FaqList } from "../components/faq-list";
import { trackCta } from "../lib/track-cta";
import { PLAN_LIMITS, PLAN_PRICES } from "@/shared/types";
import { buttonClass } from "../ui/button-class";
import { Table, Th, Td } from "../ui/misc";

const PATH = "/branded-link-shortener";

const STEPS = [
  {
    title: "Adicione o nome de host no EliLink",
    body: "Na página Domínios, digite um nome de host seu, como go.suaempresa.com. O EliLink mostra o registro para adicionar, com um botão de copiar.",
  },
  {
    title: "Adicione o registro CNAME",
    body: "No seu provedor de DNS, adicione um CNAME de go.suaempresa.com para links.primire.com.br. Nós o vemos, geralmente em minutos, e emitimos um certificado TLS. Nada para renovar, nunca.",
  },
  {
    title: "Crie links com as palavras que você escolher",
    body: "go.suaempresa.com/oferta em vez de uma sequência de letras aleatórias. Cada link ganha um código QR, e os cliques aparecem por país, origem e dispositivo.",
  },
] as const;

const PLANS = [
  [
    "Free",
    "$0",
    `Domínio compartilhado do EliLink com slugs aleatórios, ${PLAN_LIMITS.free.links} links. Sem domínio personalizado.`,
  ],
  [
    "Hobby",
    `${PLAN_PRICES.hobby} por mês`,
    `${PLAN_LIMITS.hobby.domains} domínio personalizado, slugs que você escolhe, ${formatNumber(PLAN_LIMITS.hobby.links)} links, códigos QR nas suas cores e com seu logotipo.`,
  ],
  [
    "Pro",
    `${PLAN_PRICES.pro} por mês`,
    `${PLAN_LIMITS.pro.domains} domínios personalizados, ${formatNumber(PLAN_LIMITS.pro.links)} links, ${PLAN_LIMITS.pro.members} membros, um ano de estatísticas.`,
  ],
] as const;

const FAQ = [
  [
    "Por que não posso escolher slugs no domínio compartilhado?",
    "O domínio compartilhado é usado por todas as contas, então as palavras escolhidas ali iriam para quem as pegasse primeiro. No seu próprio domínio, todo slug é seu.",
  ],
  [
    "Posso manter os links curtos que já imprimi?",
    "Sim, se estiverem em um domínio seu. Importe do Bitly, Rebrandly, Short.io ou Dub e as mesmas URLs curtas continuam funcionando nesse domínio, conferido por um registro TXT para funcionar antes de você mover o CNAME dele. Um link impresso no domínio do próprio encurtador, como bit.ly, fica com aquele serviço.",
  ],
  [
    "O que acontece na página inicial do domínio?",
    "Você escolhe para onde go.suaempresa.com sozinho leva as pessoas, geralmente seu site principal.",
  ],
  [
    "Vocês guardam os endereços IP dos visitantes?",
    "Não. Um clique registra país, origem, dispositivo e hora, e nada que identifique a pessoa.",
  ],
] as const;

export function BrandedLinkShortenerPage() {
  return (
    <MarketingPage
      path={PATH}
      title="Encurtador de URL personalizado"
      intro="Um encurtador de links com a sua marca no seu próprio domínio, com as palavras que você escolher depois da barra, nos planos Hobby e Pro. As pessoas veem quem enviou um link antes de tocar nele."
    >
      <FramedSections>
        <FrameSection title="Configure em três passos">
          <p className="max-w-3xl text-pretty text-muted">
            Domínios personalizados vêm com os planos pagos: {PLAN_LIMITS.hobby.domains} no Hobby (
            {PLAN_PRICES.hobby} por mês), {PLAN_LIMITS.pro.domains} no Pro ({PLAN_PRICES.pro} por
            mês). O plano gratuito usa nosso domínio compartilhado. Um dono ou administrador
            adiciona o domínio.
          </p>
          <ol className="grid gap-6 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex flex-col gap-2">
                <span className="tnum text-sm font-bold text-accent">{index + 1}</span>
                <h3 className="font-bold">{step.title}</h3>
                <p className="text-pretty text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </FrameSection>

        <FrameSection title="Por que colocar sua marca em um link curto">
          <p className="max-w-3xl text-pretty text-muted">
            Um link de um encurtador genérico pode levar a qualquer lugar, então as pessoas hesitam
            antes de tocar nele, e os filtros de spam tratam do mesmo jeito. Um link no seu próprio
            domínio diz quem o enviou, e as palavras depois da barra dizem o que há por trás dele.
            Com o EliLink isso custa {PLAN_PRICES.hobby} por mês, certificado incluído.
          </p>
        </FrameSection>

        <FrameSection title="Quanto custa">
          <Table minWidth="min-w-xl" className="lit rounded-3xl border border-border">
            <thead>
              <tr>
                <Th>Plano</Th>
                <Th>Preço</Th>
                <Th>Links com a sua marca</Th>
              </tr>
            </thead>
            <tbody>
              {PLANS.map(([plan, price, includes]) => (
                <tr key={plan}>
                  <Td className="font-bold">{plan}</Td>
                  <Td className="tnum whitespace-nowrap">{price}</Td>
                  <Td className="text-muted">{includes}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="text-sm text-muted">
            Veio de outra ferramenta? Veja{" "}
            <Link to="/rebrandly-alternative" className="text-accent underline underline-offset-4">
              EliLink e Rebrandly
            </Link>{" "}
            ou{" "}
            <Link to="/compare" className="text-accent underline underline-offset-4">
              todas as comparações
            </Link>
            .
          </p>
        </FrameSection>

        <FrameSection title="Perguntas">
          <FaqList faqs={FAQ.map(([q, a]) => ({ q, a }))} />
        </FrameSection>

        <EndBand
          title="Coloque seu primeiro link no seu próprio domínio."
          note={
            <>
              Comece grátis, adicione um domínio quando precisar. Todos os planos estão na nossa{" "}
              <Link to="/pricing" className="text-accent underline underline-offset-4">
                página de preços
              </Link>
              .
            </>
          }
        >
          <Link
            to="/signup"
            onClick={() => trackCta("branded_page_signup")}
            className={buttonClass({ variant: "primary", className: "h-11 px-6 text-base" })}
          >
            Cadastre-se grátis
          </Link>
        </EndBand>
      </FramedSections>
    </MarketingPage>
  );
}
