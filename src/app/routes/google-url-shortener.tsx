import { Link } from "@tanstack/react-router";
import { MarketingPage } from "../components/marketing-page";
import { EndBand, FrameSection, FramedSections } from "../components/marketing-kit";
import { FaqList } from "../components/faq-list";
import { trackCta } from "../lib/track-cta";
import { PLAN_LIMITS, PLAN_PRICES } from "@/shared/types";
import { buttonClass } from "../ui/button-class";

const TIMELINE = [
  [
    "2018",
    "O Google anuncia o fim do seu encurtador de URL e para de aceitar novos links. Os existentes continuam redirecionando.",
  ],
  [
    "Julho de 2024",
    "O Google diz que todo link goo.gl vai parar de funcionar depois de 25 de agosto de 2025 e responder com um 404.",
  ],
  [
    "23 de agosto de 2024",
    "Uma parcela crescente dos links começa a mostrar um aviso antes de redirecionar: “Este link não vai mais funcionar em um futuro próximo.”",
  ],
  [
    "1º de agosto de 2025",
    "O Google muda o plano: só os links sem atividade no fim de 2024, os que mostravam o aviso, vão parar. Links ainda em uso continuam funcionando.",
  ],
  ["25 de agosto de 2025", "Os links que mostravam o aviso param de funcionar."],
] as const;

const MOVE_STEPS = [
  [
    "Descubra para onde cada link ia",
    "Abra cada link goo.gl que você ainda tiver. Se ele redirecionar, anote o destino. Se estiver morto, procure o endereço no e-mail, documento ou postagem onde você o compartilhou primeiro.",
  ],
  [
    "Crie um novo link curto",
    `Cole o destino no EliLink. No plano gratuito, o link ganha um slug aleatório no nosso domínio. A partir de ${PLAN_PRICES.hobby} por mês, ele pode ficar no seu próprio domínio, com as palavras que você escolher.`,
  ],
  [
    "Troque o link antigo onde as pessoas o encontram",
    "Atualize seu site, perfis, assinaturas de e-mail e documentos. Para qualquer coisa impressa, faça um código QR para o novo link curto.",
  ],
  [
    "Acompanhe os cliques",
    "Cada link conta seus cliques por país, origem e dispositivo, para você ver quais lugares antigos ainda enviam pessoas.",
  ],
] as const;

const FAQ = [
  [
    "Os links goo.gl ainda funcionam?",
    "Alguns sim. O Google manteve os links que ainda estavam em uso e desligou os que mostravam um aviso de desativação no fim de 2024. Para conferir um, abra-o: se ele levar você direto à página, sem mensagem, o Google diz que ele continuará funcionando.",
  ],
  [
    "Os links maps.app.goo.gl são afetados?",
    "Não. O Google diz que os links goo.gl que os próprios aplicativos dele criam, como os que o Google Maps compartilha, continuam funcionando.",
  ],
  [
    "Posso recuperar meu link goo.gl morto?",
    "Não. O Google não os reativa nem os move para outro lugar. Crie um novo link curto para o mesmo destino e troque o antigo onde puder.",
  ],
  [
    "Como evito que isso aconteça de novo?",
    "Coloque seus links curtos em um domínio seu. Se um serviço de links fechar ou mudar os termos, você aponta o domínio para outro lugar e os links que imprimiu mantêm o endereço.",
  ],
] as const;

const SOURCES = [
  [
    "https://blog.google/technology/developers/googl-link-shortening-update/",
    "Google, “We’re updating our plans for goo.gl links”, 1º de agosto de 2025",
  ],
  [
    "https://developers.googleblog.com/en/google-url-shortener-links-will-no-longer-be-available/",
    "Google for Developers, “Google URL Shortener links will no longer be available”, 18 de julho de 2024",
  ],
] as const;
export function GoogleUrlShortenerPage() {
  return (
    <MarketingPage
      path="/google-url-shortener"
      title="Encurtador de URL do Google (goo.gl): o que aconteceu e o que usar agora"
      intro="O Google encerrou seu encurtador de URL e desligou os links goo.gl que ninguém usava. Aqui está o que ainda funciona e como mover seus links para um lugar que você controla."
    >
      <FramedSections>
        <FrameSection title="A resposta curta">
          <p className="max-w-3xl text-pretty text-muted">
            Você não pode mais criar links goo.gl, e não pode desde 2018. Os links que ainda
            recebiam cliques no fim de 2024 continuam funcionando. O restante parou em 25 de agosto
            de 2025 e não vai voltar. Se você precisa de um encurtador de links agora, crie os novos
            links em um serviço do qual possa sair, de preferência em um domínio seu.
          </p>
        </FrameSection>

        <FrameSection className="grid gap-10 sm:grid-cols-[1fr_2fr]">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            O que o Google fez, e quando
          </h2>
          <ol className="flex flex-col gap-4 border-l border-border pl-6">
            {TIMELINE.map(([when, what]) => (
              <li key={when}>
                <p className="font-bold">{when}</p>
                <p className="mt-1 text-pretty text-muted">{what}</p>
              </li>
            ))}
          </ol>
        </FrameSection>

        <FrameSection
          title={
            <>
              Mova seus links goo.gl para o EliLink{" "}
              <span className="text-muted">em quatro passos.</span>
            </>
          }
        >
          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {MOVE_STEPS.map(([title, body], index) => (
              <li key={title} className="pr-6">
                <span className="tnum text-sm font-bold text-accent">{index + 1}</span>
                <p className="mt-1 font-bold">{title}</p>
                <p className="mt-1 text-sm text-pretty text-muted">{body}</p>
              </li>
            ))}
          </ol>
        </FrameSection>

        <FrameSection title="Por que seu próprio domínio importa">
          <p className="max-w-3xl text-pretty text-muted">
            Um link goo.gl pertencia ao Google, então, quando o Google parou, o link parou junto, em
            cada panfleto e em cada e-mail antigo. Um link em um domínio seu, como
            go.suaempresa.com/cardapio, mantém o endereço seja qual for o serviço por trás dele. O
            EliLink inclui um domínio personalizado no Hobby ({PLAN_PRICES.hobby} por mês) e{" "}
            {PLAN_LIMITS.pro.domains} no Pro ({PLAN_PRICES.pro}), e é de código aberto, então você
            pode operá-lo por conta própria.
          </p>
        </FrameSection>

        <FrameSection title="Perguntas">
          <FaqList faqs={FAQ.map(([q, a]) => ({ q, a }))} />
          <div className="flex flex-col gap-1 text-xs text-muted">
            <p>Fontes:</p>
            <ul className="flex flex-col gap-1">
              {SOURCES.map(([href, label]) => (
                <li key={href}>
                  <a
                    href={href}
                    rel="noreferrer"
                    className="text-accent underline underline-offset-4"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </FrameSection>

        <EndBand
          title="Crie os novos links em um lugar do qual você possa sair."
          note={`Sem cartão de crédito. ${PLAN_LIMITS.free.links} links no plano gratuito.`}
        >
          <Link
            to="/signup"
            onClick={() => trackCta("googl_page_signup")}
            className={buttonClass({ variant: "primary", className: "h-11 px-6 text-base" })}
          >
            Cadastre-se grátis
          </Link>
        </EndBand>
      </FramedSections>
    </MarketingPage>
  );
}
