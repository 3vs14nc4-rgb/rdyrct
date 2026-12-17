/** Every competitor figure is what the vendor's pricing page stated on CHECKED: recheck before changing a number.
 * Each page is prerendered at its own path, so three pages share a component, not a parameterised route. */
import type { ReactNode } from "react";
import { formatNumber } from "@/shared/format";
import { Link } from "@tanstack/react-router";
import { MarketingPage } from "../components/marketing-page";
import { MarketingLink } from "../components/marketing-link";
import { EndBand, FrameSection, FramedSections } from "../components/marketing-kit";
import { FaqList } from "../components/faq-list";
import { trackCta } from "../lib/track-cta";
import { PLAN_LIMITS, PLAN_PRICES } from "@/shared/types";
import { buttonClass } from "../ui/button-class";
import { SUPPORT_EMAIL } from "../ui/footer";
import { Table, Th, Td } from "../ui/misc";

const LIT_TABLE = "lit rounded-3xl border border-border";
import { ArrowRight } from "../ui/icons";

const CHECKED = "novembro de 2026";

const ORG_FAQ: [string, string] = [
  "Quantas organizações cada plano do EliLink inclui?",
  `${PLAN_LIMITS.pro.orgs}, no Free, Hobby e Pro igualmente. Só o dono paga, e os colegas de equipe entram nela. Para várias organizações, envie um e-mail sobre o Enterprise.`,
];

const ELILINK_PRICE_LINE = `Grátis, ou ${PLAN_PRICES.hobby} por mês com um domínio personalizado`;

const ELILINK_ROWS = {
  entry: `Hobby, ${PLAN_PRICES.hobby} por mês`,
  links: `${formatNumber(PLAN_LIMITS.hobby.links)} links mantidos por vez (exclua um para liberar uma vaga)`,
  domains: `${PLAN_LIMITS.hobby.domains} domínio personalizado`,
  history: `${PLAN_LIMITS.hobby.analyticsDays} dias (${PLAN_LIMITS.pro.analyticsDays} no Pro, ${PLAN_PRICES.pro} por mês)`,
  free: `${PLAN_LIMITS.free.links} links, ${PLAN_LIMITS.free.analyticsDays} dias de estatísticas, ${formatNumber(PLAN_LIMITS.free.trackedClicks)} cliques contados por mês, sem domínio personalizado`,
};

interface Alternative {
  name: string;
  path: string;
  pricingUrl: string;
  checked?: string;
  blurb: string;
  theirPrice: string;
  title: string;
  intro: string;
  answer: string;
  theirs: typeof ELILINK_ROWS;
  theyWin: string[];
  weWin: string[];
  plans: [plan: string, price: string, includes: string][];
  planNote: string;
  faq: [question: string, answer: string][];
  blog?: { href: string; label: string };
}

const ALTERNATIVES = {
  bitly: {
    name: "Bitly",
    path: "/bitly-alternative",
    pricingUrl: "bitly.com/pages/pricing",
    blurb: "O encurtador mais conhecido, com um nível Enterprise",
    theirPrice: "A partir de $29 por mês com um domínio personalizado",
    title: "Alternativa ao Bitly: EliLink vs Bitly",
    intro:
      "Quanto cada um custa quando você quer links no seu próprio domínio, e quem deve ficar onde está.",
    answer: `O primeiro plano do Bitly com domínio personalizado é o Growth, a $29 por mês na cobrança anual. O EliLink inclui um a partir de ${PLAN_PRICES.hobby} por mês. Se você só precisa de links com a sua marca, essa é a diferença. Se precisa de um contrato enterprise, o Bitly é a escolha mais segura.`,
    theirs: {
      entry: "Growth, $29 por mês (cobrado anualmente)",
      links: "500 novos links por mês, renovando todo mês",
      domains: "1 domínio personalizado",
      history: "4 meses (1 ano no Premium, $199 por mês)",
      free: "5 links e 2 códigos QR por mês, mostrados com anúncios, sem domínio personalizado",
    },
    theyWin: [
      "Um nível Enterprise com preço personalizado e dois anos de histórico de cliques, para uma empresa que precisa de um contrato com fornecedor.",
      "A cota de links dele renova todo mês. 500 novos links por mês somam mais do que um limite de links mantidos por vez, que é o que o EliLink tem.",
      "O Premium permite 3.000 links e 200 códigos QR por mês, com um ano de dados de cliques.",
      "É o nome mais conhecido, o que importa quando uma equipe jurídica ou de compras precisa aprovar a ferramenta.",
    ],
    weWin: [
      `Um domínio personalizado a partir de ${PLAN_PRICES.hobby} por mês em vez de $29, e ${PLAN_LIMITS.pro.domains} domínios no Pro por ${PLAN_PRICES.pro}.`,
      "Sem salto de $29 para $199 sem nada no meio.",
      "Estatísticas de cliques que nunca guardam o endereço IP de um visitante.",
      "A API e o conector MCP em todos os planos, e código público que você pode hospedar por conta própria.",
    ],
    plans: [
      ["Free", "$0", "5 links, 2 códigos QR por mês, anúncios"],
      [
        "Core",
        "$10 por mês, só anual",
        "100 links, 5 códigos QR, 30 dias de dados, sem domínio personalizado",
      ],
      [
        "Growth",
        "$29 por mês, anual",
        "500 links, 10 códigos QR, 4 meses de dados, um domínio personalizado",
      ],
      ["Premium", "$199 por mês, anual", "3.000 links, 200 códigos QR, 1 ano de dados"],
      ["Enterprise", "Personalizado", "Limites personalizados, 2 anos de dados"],
    ],
    planNote:
      "A página do Bitly mostrou preços anuais só para Growth e Premium, então pagar mês a mês custa mais.",
    faq: [
      [
        "Como saio do Bitly sem quebrar links antigos?",
        "Links em bit.ly ficam com o Bitly, então mantenha essa conta enquanto eles precisarem funcionar. Crie novos links no seu próprio domínio daqui em diante.",
      ],
      [
        "O EliLink é mais barato que o Bitly?",
        `Para um domínio personalizado, sim: ${PLAN_PRICES.hobby} por mês contra $29 por mês. Os planos Free e Core do Bitly custam menos, mas não têm domínio personalizado.`,
      ],
      [
        "O EliLink tem uma API?",
        "Sim, em todos os planos, junto com um servidor MCP para assistentes de IA.",
      ],
      ORG_FAQ,
    ],
    blog: { href: "/blog/migrate-from-bitly", label: "Como migrar do Bitly" },
  },
  rebrandly: {
    name: "Rebrandly",
    path: "/rebrandly-alternative",
    pricingUrl: "rebrandly.com/pricing",
    blurb: "Links com a sua marca e códigos QR",
    theirPrice: "Grátis, ou a partir de $11 por mês cobrado anualmente",
    title: "Alternativa ao Rebrandly: EliLink vs Rebrandly",
    intro: "Onde cada um é mais barato, e a única coisa que o Rebrandly dá de graça e nós não.",
    answer: `O plano gratuito do Rebrandly inclui um domínio personalizado e o nosso não. Passando dos planos gratuitos, o EliLink custa menos: um domínio personalizado a partir de ${PLAN_PRICES.hobby} por mês, onde o Essentials do Rebrandly custa $11 por mês cobrado anualmente. Se você precisa de um domínio sem pagar, use o Rebrandly.`,
    theirs: {
      entry: "Free, $0 (Essentials $11 por mês cobrado anualmente, $16 mensal)",
      links: "10 novos links e 10 códigos QR por mês no Free, 250 no Essentials",
      domains: "1 domínio personalizado no Free, 2 no Essentials",
      history: "Não informado (dados de conversão mantidos por 6 meses no Professional)",
      free: "10 links e 10 códigos QR por mês, 1 domínio personalizado, códigos QR com marca d’água",
    },
    theyWin: [
      "Um domínio personalizado no plano gratuito, mais um domínio rebrand.ly grátis.",
      "Dois domínios personalizados no Essentials, contra um no nosso Hobby.",
      "A cota de links dele renova todo mês, onde o EliLink limita os links que você mantém por vez.",
      "Códigos QR contados junto com links, com 1.500 de cada por mês no Professional.",
    ],
    weWin: [
      `O Pro custa ${PLAN_PRICES.pro} por mês por ${PLAN_LIMITS.pro.domains} domínios e ${formatNumber(PLAN_LIMITS.pro.links)} links. O Professional do Rebrandly lista 3 domínios a $32 por mês cobrado anualmente, $39 mensal.`,
      `${PLAN_LIMITS.pro.analyticsDays} dias de histórico de cliques no Pro.`,
      "Sem marca d’água nos códigos QR, e nenhum endereço IP guardado em nenhum clique.",
      "Colegas de equipe em todos os planos, a partir de 3 no Free. O plano Free do Rebrandly não tem nenhum.",
    ],
    plans: [
      ["Free", "$0", "10 links e 10 códigos QR por mês, 1 domínio personalizado, marca d’água"],
      ["Essentials", "$11 por mês anual, $16 mensal", "250 links e códigos QR, 2 domínios"],
      [
        "Professional",
        "$32 por mês anual, $39 mensal",
        "1.500 links e códigos QR, 3 domínios, 2+ colegas de equipe",
      ],
      [
        "Growth",
        "$149 por mês anual, $179 mensal",
        "3.500 links e códigos QR, 10 domínios, 1 ano de dados de conversão",
      ],
      [
        "Enterprise",
        "Orçamento personalizado",
        "Limites personalizados, 2 anos de dados de conversão",
      ],
    ],
    planNote:
      "Preços da aba Standard Plans do Rebrandly, cobrado anualmente e mês a mês. Uma aba High Volume Plans lista planos maiores.",
    faq: [
      [
        "O Rebrandly tem um domínio personalizado grátis?",
        "Sim, um no plano gratuito. O plano gratuito do EliLink não tem domínio personalizado: isso começa no Hobby.",
      ],
      [
        "Qual é melhor para códigos QR?",
        "O Rebrandly conta códigos QR por mês e coloca marca d’água neles no Free. O EliLink tem um gerador de QR grátis sem conta e sem marca d’água, e códigos QR com logotipo e cores nos planos pagos.",
      ],
      [
        "Posso usar mais de uma organização?",
        `Cada plano cobre uma organização, e só o dono paga. Para várias organizações, envie um e-mail sobre o Enterprise.`,
      ],
    ],
    // Not /blog/rebrandly-alternatives: that post redirects back to this page.
    blog: { href: "/blog/rebrandly-vs-bitly", label: "Rebrandly vs Bitly, comparados" },
  },
  dub: {
    name: "Dub",
    path: "/dub-alternative",
    pricingUrl: "dub.co/pricing",
    blurb: "Gerenciamento de links feito para volume",
    theirPrice: "A partir de $90 por mês, nenhum plano gratuito listado",
    title: "Alternativa ao Dub: EliLink vs Dub",
    intro:
      "O Dub é feito para volume. Aqui está quanto isso custa, e quando é mais do que você precisa.",
    answer: `A página de preços do Dub não lista plano gratuito, e os planos dele começam em $90 por mês. O EliLink inclui um domínio personalizado a partir de ${PLAN_PRICES.hobby} por mês. Se você cria milhares de links por mês, o Dub é feito para isso e nós não. Se cria algumas centenas, você está pagando por volume que não vai usar.`,
    theirs: {
      entry: "Business, $90 por mês",
      links: "10.000 novos links por mês",
      domains: "100 domínios personalizados",
      history: "3 anos (5 anos no Advanced, $300 por mês)",
      free: "Nenhum plano gratuito listado, um teste de 14 dias do Business e do Advanced",
    },
    theyWin: [
      "10.000 novos links e 250.000 eventos rastreados por mês no Business, e 50.000 links no Advanced.",
      "100 domínios personalizados e 10 usuários no Business, 250 domínios e 20 usuários no Advanced.",
      "Três a cinco anos de histórico de estatísticas, contra 30 a 365 dias no EliLink.",
    ],
    weWin: [
      `Um domínio personalizado a partir de ${PLAN_PRICES.hobby} por mês, e ${PLAN_LIMITS.pro.domains} domínios no Pro por ${PLAN_PRICES.pro}, onde o Dub começa em $90.`,
      `Um plano gratuito, com ${PLAN_LIMITS.free.links} links e um gerador de código QR. O Dub não lista nenhum.`,
      "Estatísticas de cliques que nunca guardam o endereço IP de um visitante.",
      "A API e o conector MCP em todos os planos. Os dois podem ser hospedados por conta própria: o código do Dub é AGPL-3.0 com uma pasta enterprise sob licença comercial, o do EliLink é MIT.",
    ],
    plans: [
      [
        "Business",
        "$90 por mês",
        "10.000 novos links e 250.000 eventos por mês, 100 domínios, 10 usuários",
      ],
      [
        "Advanced",
        "$300 por mês",
        "50.000 novos links e 1 milhão de eventos por mês, 250 domínios, 20 usuários",
      ],
      ["Enterprise", "Personalizado, anual", "Links, eventos, domínios e usuários ilimitados"],
    ],
    planNote:
      "A página do Dub mostra um alternador anual anunciando um desconto de 10%, sem valores em dólares. Sites de avaliação discordam sobre se um nível gratuito ainda existe, então confirme na página deles.",
    faq: [
      [
        "O Dub tem um plano gratuito?",
        "A página de preços dele lista um teste de 14 dias e nenhum plano gratuito. O plano Free do EliLink não tem cartão nem relógio de teste, mas também não tem domínio personalizado.",
      ],
      [
        "Quando o Dub é a melhor escolha?",
        "Quando você cria milhares de links por mês, precisa de cem domínios ou quer anos de histórico de cliques. O EliLink vai até 3.000 links mantidos por vez no Pro.",
      ],
      [
        "Posso testar o EliLink antes de mudar?",
        "Sim. O plano Free não precisa de cartão, e o gerador de QR não precisa de conta.",
      ],
      ORG_FAQ,
    ],
  },
  shortio: {
    name: "Short.io",
    path: "/short-io-alternative",
    pricingUrl: "short.io/pricing",
    blurb: "Links com a sua marca com um plano gratuito grande",
    theirPrice: "Grátis, ou $5 por mês por mais",
    title: "Alternativa ao Short.io: EliLink vs Short.io",
    intro: "O Short.io é mais barato nos números brutos. Aqui está quando isso para de importar.",
    answer: `O Short.io ganha de nós em preço e tamanho do plano gratuito: o plano gratuito dele lista 5 domínios personalizados, e o nosso nenhum. Somos a melhor escolha quando você se importa que as estatísticas de cliques nunca guardem o endereço IP de um visitante, ou quer hospedar o código por conta própria. Para um orçamento sem outras necessidades, fique com o Short.io.`,
    theirs: {
      entry: "Free, $0 (Hobby $5 por mês)",
      links: "1.000 links com a sua marca no Free, emitidos uma vez para a vida da conta",
      domains: "5 domínios personalizados no Free, 7 no Hobby",
      history: "Não informado",
      free: "1.000 links com a sua marca, 50.000 cliques rastreados por mês, 5 domínios personalizados, 1 usuário",
    },
    theyWin: [
      "Um plano gratuito com 5 domínios personalizados e 1.000 links com a sua marca.",
      "Hobby a $5 por mês por 2.500 links e 100.000 cliques rastreados.",
      "Links e cliques ilimitados no Pro a $18 por mês.",
    ],
    weWin: [
      "Estatísticas de cliques que nunca guardam um endereço IP: só país, origem, dispositivo e hora.",
      "Código público que você pode implantar na sua própria conta Cloudflare, sem limites.",
      `Membros da equipe em todos os planos (${PLAN_LIMITS.free.members} no Free, ${PLAN_LIMITS.pro.members} no Pro). Os planos Free, Hobby e Pro do Short.io são de um usuário cada.`,
      "A API e o conector MCP em todos os planos.",
    ],
    plans: [
      ["Free", "$0", "1.000 links com a sua marca, 50.000 cliques por mês, 5 domínios, 1 usuário"],
      ["Hobby", "$5 por mês", "2.500 links, 100.000 cliques por mês, 7 domínios"],
      ["Pro", "$18 por mês", "Links e cliques ilimitados, 10 domínios, 1 usuário"],
      ["Team", "$48 por mês", "Links e cliques ilimitados, 50 domínios, usuários ilimitados"],
      ["Enterprise", "$148 por mês", "Domínios e usuários ilimitados"],
    ],
    planNote:
      "A tabela do Short.io não diz qual ciclo de cobrança os preços usam, e a cota de links com a sua marca é emitida uma vez para a vida da conta.",
    faq: [
      [
        "O plano gratuito do Short.io é grátis mesmo?",
        "A página de preços dele lista um plano gratuito sem cartão. Depois de 50.000 cliques rastreados em um mês, as estatísticas são restringidas, mas os links existentes continuam funcionando.",
      ],
      [
        "Por que eu escolheria o EliLink em vez de um plano gratuito maior?",
        "Principalmente por privacidade e posse: nenhum endereço IP guardado, e código público que você pode hospedar por conta própria.",
      ],
      [
        "Os dois deixam eu usar meu próprio domínio?",
        `Sim. O Short.io inclui domínios no plano gratuito. O EliLink inclui ${PLAN_LIMITS.hobby.domains} a partir do Hobby e ${PLAN_LIMITS.pro.domains} no Pro.`,
      ],
      ORG_FAQ,
    ],
    // No blog link: /blog/short-io-alternatives redirects back to this page.
  },
  tinyurl: {
    name: "TinyURL",
    path: "/tinyurl-alternative",
    pricingUrl: "tinyurl.com/app/pricing",
    blurb: "O encurtador gratuito mais antigo, com domínios com marca pagos",
    theirPrice: "Grátis, ou $9 por mês com um domínio com marca",
    title: "Alternativa ao TinyURL: EliLink vs TinyURL",
    intro:
      "O TinyURL é grátis até você querer seu próprio domínio ou seus números. Aqui está quanto cada um custa então.",
    answer: `O TinyURL encurta um link de graça, sem conta. Os domínios com marca e as estatísticas dele começam no Pro a $9 por mês, com 125 novos links por mês. O EliLink inclui um domínio personalizado e 30 dias de estatísticas de cliques a partir de ${PLAN_PRICES.hobby} por mês. Se você só precisa de um link curto e nada sobre quem clicou, a ferramenta gratuita do TinyURL basta.`,
    theirs: {
      entry: "Pro, $9 por mês ($108 por ano)",
      links: "125 novos links por mês no Pro, $1,50 por cada 10 a mais",
      domains: "3 domínios com marca no Pro",
      history: "Não informado na página de preços",
      free: "Links curtos sem conta; domínios com marca e estatísticas precisam de um plano pago",
    },
    theyWin: [
      "Encurte quantos links quiser sem conta nenhuma. A página inicial do EliLink faz um link sem conta, depois pede para você se cadastrar.",
      "3 domínios com marca no Pro a $9 por mês, onde nosso Hobby tem 1 (o Pro tem 5, pelos mesmos $9).",
      "Cliques rastreados ilimitados no Pro, e Bulk 50K a $69 por mês por 50.000 novos links por mês.",
      "Datas de expiração de link que você pode definir, e um plano Enterprise com garantia de 99,9% de disponibilidade.",
    ],
    weWin: [
      `Um domínio personalizado a partir de ${PLAN_PRICES.hobby} por mês em vez de $9.`,
      `Um limite nos links que você mantém, não nos que cria: ${formatNumber(PLAN_LIMITS.hobby.links)} no Hobby, sem cobrança por cada 10 a mais.`,
      `Colegas de equipe em todos os planos (${PLAN_LIMITS.free.members} no Free, ${PLAN_LIMITS.pro.members} no Pro).`,
      "Estatísticas de cliques que nunca guardam o endereço IP de um visitante, a API e o conector MCP em todos os planos, e código público que você pode hospedar por conta própria.",
    ],
    plans: [
      ["Free", "$0", "Links curtos sem conta, sem domínio com marca ou estatísticas"],
      [
        "Pro",
        "$9 por mês ($108 por ano)",
        "125 links por mês (+$1,50 por 10), cliques rastreados ilimitados, 3 domínios com marca",
      ],
      [
        "Bulk 50K",
        "$69 por mês ($828 por ano)",
        "50.000 links e 50.000 cliques rastreados por mês, 3 domínios com marca",
      ],
      [
        "Enterprise",
        "A partir de $3.999 por ano",
        "Limites personalizados, garantia de 99,9% de disponibilidade",
      ],
    ],
    planNote:
      "A página do TinyURL lista cada plano pago com um valor mensal e um anual, antes de impostos. A coluna Free dele mostra os limites como ícones em vez de números, então confira lá o detalhe.",
    faq: [
      [
        "O TinyURL é grátis?",
        "Criar um link curto é grátis, sem conta. Domínios com marca, estatísticas de links e edição vêm com os planos pagos dele, a partir de $9 por mês.",
      ],
      [
        "Meus links antigos do TinyURL continuam funcionando se eu mudar?",
        "Links em tinyurl.com ficam com o TinyURL, então deixe-os onde estão. Crie novos links no seu próprio domínio daqui em diante, e esses se mudam com você.",
      ],
      [
        "Bitly ou TinyURL?",
        `O primeiro plano do Bitly com domínio personalizado custa $29 por mês, o do TinyURL $9 e o do EliLink ${PLAN_PRICES.hobby}. Nossa página do Bitly tem o detalhe.`,
      ],
    ],
  },
  flowcode: {
    name: "Flowcode",
    path: "/flowcode-alternative",
    pricingUrl: "flowcode.com/pricing",
    checked: "novembro de 2026",
    blurb: "Uma plataforma de código QR para marcas, com páginas de destino",
    theirPrice: "Grátis para 2 códigos, ou $25 por mês (anual)",
    title: "Alternativa ao Flowcode: EliLink vs Flowcode",
    intro:
      "O Flowcode é uma plataforma de QR feita para grandes marcas. Aqui está quanto custa, e quando o EliLink é a escolha mais simples.",
    answer: `O plano gratuito do Flowcode mantém 2 códigos com estatísticas para 500 leituras, e o primeiro plano pago dele, Pro Plus, é $25 por mês cobrado anualmente por 50 códigos. O plano gratuito do EliLink mantém ${PLAN_LIMITS.free.links} links, cada um com um código QR, e um domínio personalizado começa em ${PLAN_PRICES.hobby} por mês. Se você precisa de páginas de destino, integrações de CRM ou uma equipe enterprise, o Flowcode é feito para isso e nós não.`,
    theirs: {
      entry: "Não informado. Primeiro plano pago: Pro Plus, $25 por mês, cobrado anualmente",
      links: "50 códigos no Pro Plus, 2 no Free, 150 ou mais no Growth",
      domains: "Não informado na página de preços",
      history: "Não informado na página de preços",
      free: "2 códigos, estatísticas para 500 leituras, 1 assento",
    },
    theyWin: [
      "Páginas de destino para cada código: 2 no Free, 50 no Pro Plus, mais no Growth.",
      "Integrações de CRM e CDP, retargeting de público e pixels de rastreamento personalizados nos planos mais altos dele.",
      "Recursos Enterprise: uma API, um estúdio de design de marca, espaços de trabalho ilimitados e uma equipe dedicada de sucesso do cliente.",
      "É feito para grandes marcas, o que ajuda quando uma equipe de compras precisa aprovar a ferramenta.",
    ],
    weWin: [
      `${PLAN_LIMITS.free.links} links no plano gratuito, cada um com um código QR, contra 2 códigos no do Flowcode.`,
      `Um domínio personalizado a partir de ${PLAN_PRICES.hobby} por mês, e códigos com logotipo e cores em todos os planos pagos.`,
      "Preços que você pode ler: todos os planos estão na nossa página de preços, sem demonstração para agendar.",
      "Leituras contadas por país, dispositivo e hora, nunca com um endereço IP, mais a API e o conector MCP em todos os planos e código público que você pode hospedar por conta própria.",
    ],
    plans: [
      [
        "Free",
        "$0",
        "2 Flowcodes, 2 páginas de destino, estatísticas para 500 leituras, 1 assento",
      ],
      [
        "Pro Plus",
        "$25 por mês, cobrado anualmente",
        "50 Flowcodes e páginas de destino, estatísticas para 6.000 leituras, controle de logotipo e cor HEX",
      ],
      [
        "Growth",
        "$250, só anual",
        "A partir de 150 Flowcodes e páginas de destino, estatísticas para as primeiras 10.000 leituras, integrações de CRM e acesso à API",
      ],
      [
        "Growth Plus",
        "Baseado em uso",
        "Painéis em tempo real, construtor de público, integrações de CRM e CDP",
      ],
      [
        "Enterprise",
        "Personalizado",
        "Códigos e páginas de destino ilimitados (tabela de preços se aplica), estúdio de design, integrações de API personalizadas",
      ],
    ],
    planNote:
      "A página do Flowcode não diz o que acontece com seus códigos se você parar de pagar, e não mostra preço mensal para o Pro Plus. Ela lista 3 assentos para o Pro Plus em um lugar e 5 em outro, então confirme lá.",
    faq: [
      [
        "O Flowcode é grátis?",
        "Ele tem um plano gratuito com 2 códigos e estatísticas para até 500 leituras. A página de preços dele não diz o que acontece quando você passa desse número.",
      ],
      [
        "O que acontece com meus códigos do Flowcode se eu parar de pagar?",
        "Não informado na página de preços. Pergunte ao Flowcode antes de imprimir. Com o EliLink, um código aponta para um link curto seu, e os links continuam redirecionando em todos os planos.",
      ],
      [
        "Qual é melhor para uma equipe pequena ou uma única campanha?",
        `Se você quer um código, um domínio personalizado e contagens de leituras por um preço fixo baixo, EliLink a partir de ${PLAN_PRICES.hobby} por mês. Se precisa de páginas de destino e links de CRM, Flowcode.`,
      ],
    ],
    blog: { href: "/blog/flowcode-alternatives", label: "Mais sobre alternativas ao Flowcode" },
  },
} satisfies Record<string, Alternative>;

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5 text-muted marker:text-accent">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function PlansSection({
  heading,
  headers,
  rows,
  note,
}: {
  heading: string;
  headers: string[];
  rows: string[][];
  note: string;
}) {
  return (
    <FrameSection title={heading}>
      <Table minWidth={headers.length > 3 ? "min-w-2xl" : "min-w-xl"} className={LIT_TABLE}>
        <thead>
          <tr>
            {headers.map((header) => (
              <Th key={header}>{header}</Th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.join(" ")}>
              {row.map((cell, i) => (
                <Td
                  key={headers[i]}
                  className={
                    i === 0
                      ? "font-bold"
                      : headers[i] === "Preço"
                        ? "tnum whitespace-nowrap"
                        : i === row.length - 1
                          ? "text-muted"
                          : undefined
                  }
                >
                  {cell}
                </Td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
      <p className="text-xs text-muted">{note}</p>
    </FrameSection>
  );
}

function Questions({ faq, blog }: Pick<Alternative, "faq" | "blog">) {
  return (
    <FrameSection title="Perguntas">
      <FaqList faqs={faq.map(([q, a]) => ({ q, a }))} />
      {blog && (
        <p className="text-sm">
          <a href={blog.href} className="text-accent underline underline-offset-4">
            {blog.label}
          </a>
        </p>
      )}
    </FrameSection>
  );
}

function SignupBand({ children }: { children?: ReactNode }) {
  return (
    <EndBand
      title="Teste grátis. Mude quando estiver pronto."
      note={
        <>
          Sem cartão de crédito. Todos os planos estão na nossa{" "}
          <Link to="/pricing" className="text-accent underline underline-offset-4">
            página de preços
          </Link>
          .
        </>
      }
    >
      <Link
        to="/signup"
        onClick={() => trackCta("alternative_page_signup")}
        className={buttonClass({ variant: "primary", className: "h-11 px-6 text-base" })}
      >
        Cadastre-se grátis
      </Link>
      {children}
    </EndBand>
  );
}

function AlternativePage({ data }: { data: Alternative }) {
  const glance = [
    ["Plano mais barato com domínio personalizado", "entry"],
    ["Links", "links"],
    ["Domínios personalizados", "domains"],
    ["Histórico de estatísticas", "history"],
    ["Plano gratuito", "free"],
  ] as const;
  return (
    <MarketingPage path={data.path} title={data.title} intro={data.intro}>
      <FramedSections>
        <FrameSection title="A resposta curta">
          <p className="max-w-3xl text-pretty text-muted">{data.answer}</p>
        </FrameSection>

        <FrameSection title={`EliLink e ${data.name}`}>
          <Table minWidth="sm:min-w-xl" className={LIT_TABLE}>
            <thead>
              <tr>
                <Th></Th>
                <Th className="bg-accent/5">EliLink</Th>
                <Th>{data.name}</Th>
              </tr>
            </thead>
            <tbody>
              {glance.map(([label, key]) => (
                <tr key={key}>
                  <Td className="font-bold">{label}</Td>
                  <Td className="bg-accent/5">{ELILINK_ROWS[key]}</Td>
                  <Td className="text-muted">{data.theirs[key]}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="text-xs text-muted">
            Números do {data.name} de {data.pricingUrl}, {data.checked ?? CHECKED}. Números do
            EliLink da nossa página de preços. Todo plano do EliLink inclui {PLAN_LIMITS.pro.orgs}{" "}
            organização; várias é Enterprise.
          </p>
        </FrameSection>

        <FrameSection className="grid gap-10 sm:grid-cols-2">
          <div className="flex flex-col gap-3">
            <h2 className="text-xl font-bold tracking-tight">
              Onde o {data.name} é a melhor escolha
            </h2>
            <BulletList items={data.theyWin} />
          </div>
          <div className="flex flex-col gap-3">
            <h2 className="text-xl font-bold tracking-tight">Onde o EliLink é a melhor escolha</h2>
            <BulletList items={data.weWin} />
          </div>
        </FrameSection>

        <PlansSection
          heading={`Planos do ${data.name}`}
          headers={["Plano", "Preço", "O que inclui"]}
          rows={data.plans}
          note={data.planNote}
        />

        <Questions faq={data.faq} blog={data.blog} />
        <SignupBand />
      </FramedSections>
    </MarketingPage>
  );
}

const QR_TOOLS = ["QR Code Monkey", "QR.io", "QR Code Generator Pro"] as const;

const QR_ROWS: [label: string, EliLink: string, theirs: [string, string, string]][] = [
  [
    "Preço",
    `Gerador grátis; links que você pode rastrear a partir do gratuito, códigos com logotipo a partir de ${PLAN_PRICES.hobby} por mês`,
    [
      "Grátis",
      "$39,99 por mês, ou $350 por ano",
      "Não mostrado ao nosso leitor (preços carregam por região)",
    ],
  ],
  [
    "Conta para criar um código",
    "Nenhuma",
    [
      "Nenhuma",
      "Sim, depois de um teste grátis de 7 dias",
      "Sim, depois de um teste grátis de 14 dias",
    ],
  ],
  ["Logotipo e cores", "Grátis", ["Grátis, com gradientes", "Sim", "Sim"]],
  [
    "Downloads",
    "PNG, SVG",
    ["PNG, SVG, PDF, EPS", "PNG, SVG", "Não informado na página de preços dele"],
  ],
  [
    "Códigos que você pode editar e rastrear",
    `Um código para um link curto: ${PLAN_LIMITS.free.links} no Free, ${formatNumber(PLAN_LIMITS.hobby.links)} no Hobby`,
    [
      "Nenhum: só códigos estáticos",
      "Códigos e leituras ilimitados",
      "2 no Starter, 50 no Advanced, 250 no Professional",
    ],
  ],
  [
    "Pessoas em uma conta",
    `${PLAN_LIMITS.free.members} no Free, ${PLAN_LIMITS.pro.members} no Pro`,
    ["Sem contas", "5", "1, 2 ou 5"],
  ],
];

const QR_PLANS: [tool: string, plan: string, price: string, includes: string][] = [
  [
    "QR Code Monkey",
    "Free",
    "$0",
    "Códigos estáticos com logotipo, cores e gradientes, anúncios na página",
  ],
  [
    "QR.io",
    "Mensal",
    "$39,99 por mês",
    "Códigos dinâmicos e estáticos e leituras ilimitados, páginas de destino, API, em massa, 5 membros da equipe",
  ],
  ["QR.io", "Anual", "$350 por ano", "O mesmo"],
  [
    "QR Code Generator Pro",
    "Starter",
    "Não mostrado",
    "2 códigos dinâmicos, 10.000 leituras, 1 usuário",
  ],
  [
    "QR Code Generator Pro",
    "Advanced",
    "Não mostrado, anual",
    "50 códigos dinâmicos, leituras ilimitadas, 100 de uma vez de um CSV, 2 usuários",
  ],
  [
    "QR Code Generator Pro",
    "Professional",
    "Não mostrado, anual",
    "250 códigos dinâmicos, leituras ilimitadas, 500 de uma vez de um CSV, 5 usuários",
  ],
  ["QR Code Generator Pro", "Enterprise", "Personalizado", "Marca branca e mais códigos"],
];

const QR_FAQ: Alternative["faq"] = [
  [
    "O QR Code Monkey é grátis?",
    "Sim. Ele cria códigos estáticos sem conta. A página dele traz anúncios do QR Code Generator Pro, que é onde ele vende contagens de leituras e códigos que você pode editar.",
  ],
  [
    "O que acontece com um código do QR.io depois do teste?",
    "O QR.io diz que códigos estáticos continuam funcionando depois do teste de 7 dias. Todo o resto precisa do único plano dele, a $39,99 por mês ou $350 por ano.",
  ],
  [
    "Posso mudar para onde um código impresso aponta?",
    "Só se o código guardar um link curto que você controla. No EliLink, crie o código para um dos seus links, depois mude o destino do link quando quiser. O código impresso fica o mesmo.",
  ],
  [
    "O EliLink coloca marca d’água nos códigos QR?",
    "Não, nem no gerador grátis nem em nenhum plano.",
  ],
];

function QrAlternativePage() {
  return (
    <MarketingPage
      path="/qr-code-monkey-alternative"
      title="Alternativa ao QR Code Monkey"
      intro="QR Code Monkey, QR.io e QR Code Generator Pro contra o EliLink: quanto custa um código, o que você pode baixar e o que é preciso para contar leituras."
    >
      <FramedSections>
        <FrameSection title="A resposta curta">
          <p className="max-w-3xl text-pretty text-muted">
            Para um código estático com seu logotipo, o QR Code Monkey e nosso{" "}
            <MarketingLink to="/qr-code-generator" className="text-accent hover:underline">
              gerador de código QR
            </MarketingLink>{" "}
            são grátis e não precisam de conta. O nosso não tem anúncios e não envia nada que você
            digita para um servidor. O QR Code Monkey tem mais formatos de download. Para contar
            leituras ou mudar um código depois de imprimir, o QR.io cobra $39,99 por mês por um
            plano. O EliLink faz isso com um link curto, grátis para {PLAN_LIMITS.free.links} links,
            com códigos com logotipo a partir de {PLAN_PRICES.hobby} por mês.
          </p>
        </FrameSection>

        <FrameSection title="EliLink e três geradores de QR">
          <Table minWidth="min-w-3xl" className={LIT_TABLE}>
            <thead>
              <tr>
                <Th></Th>
                <Th className="bg-accent/5">EliLink</Th>
                {QR_TOOLS.map((tool) => (
                  <Th key={tool}>{tool}</Th>
                ))}
              </tr>
            </thead>
            <tbody>
              {QR_ROWS.map(([label, ours, theirs]) => (
                <tr key={label}>
                  <Td className="font-bold">{label}</Td>
                  <Td className="bg-accent/5">{ours}</Td>
                  {theirs.map((value, i) => (
                    <Td key={QR_TOOLS[i]} className="text-muted">
                      {value}
                    </Td>
                  ))}
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="text-xs text-muted">
            Números de qrcode-monkey.com, qr.io/pricing e qr-code-generator.com/pricing, {CHECKED}.
            Números do EliLink da nossa página de preços.
          </p>
        </FrameSection>

        <FrameSection className="grid gap-10 sm:grid-cols-2">
          <div className="flex flex-col gap-3">
            <h2 className="text-xl font-bold tracking-tight">
              Onde os outros são a melhor escolha
            </h2>
            <BulletList
              items={[
                "O QR Code Monkey baixa PDF e EPS além de PNG e SVG, e tem gradientes de cor, modelos e uma galeria de logotipos.",
                "O QR.io tem códigos dinâmicos e leituras ilimitados em um plano, mais páginas de destino e criação em massa.",
                "O QR Code Generator Pro tem 22 tipos de código QR, páginas de destino e criação em massa a partir de um arquivo CSV.",
              ]}
            />
          </div>
          <div className="flex flex-col gap-3">
            <h2 className="text-xl font-bold tracking-tight">Onde o EliLink é a melhor escolha</h2>
            <BulletList
              items={[
                "O gerador grátis não tem anúncios, conta nem marca d’água, e o código é criado no seu navegador.",
                `Códigos que você pode reapontar e contar a partir do gratuito, e códigos com logotipo para links rastreados a partir de ${PLAN_PRICES.hobby} por mês, contra $39,99 no QR.io.`,
                "Leituras contadas por país, dispositivo e hora, nunca com um endereço IP.",
                "Links curtos, códigos QR e seu próprio domínio em uma conta, com colegas de equipe em todos os planos.",
              ]}
            />
          </div>
        </FrameSection>

        <PlansSection
          heading="Planos deles"
          headers={["Ferramenta", "Plano", "Preço", "O que inclui"]}
          rows={QR_PLANS}
          note="A página do QR Code Generator Pro carrega os preços para sua região no navegador e não mostrou nenhum ao nosso leitor, então confira lá. Ela os cota antes do VAT. O QR.io oferece uma garantia de devolução de 7 dias."
        />

        <Questions faq={QR_FAQ} />
        <SignupBand>
          <MarketingLink
            to="/qr-code-generator"
            className={buttonClass({ variant: "outline", className: "h-11 px-6 text-base" })}
          >
            Crie um código QR agora
          </MarketingLink>
        </SignupBand>
      </FramedSections>
    </MarketingPage>
  );
}

const COMPARE_CARDS = [
  ...Object.values(ALTERNATIVES).map(({ name, path, blurb, theirPrice }) => ({
    name,
    path,
    blurb,
    theirPrice,
    ourPrice: ELILINK_PRICE_LINE,
  })),
  {
    name: "QR Code Monkey",
    path: "/qr-code-monkey-alternative",
    blurb: "Geradores de QR grátis, com QR.io e QR Code Generator Pro",
    theirPrice: "Códigos estáticos grátis; QR.io $39,99 por mês",
    ourPrice: "Gerador grátis, sem conta; códigos rastreados grátis",
  },
];

function CompareIndex() {
  return (
    <MarketingPage
      path="/compare"
      title="Compare o EliLink com outros encurtadores de links"
      intro="Quanto cada um custa quando você quer links no seu próprio domínio, e quando a outra ferramenta é a melhor escolha."
    >
      <FramedSections>
        <FrameSection className="grid gap-4 sm:grid-cols-2">
          {COMPARE_CARDS.map((tool) => (
            <Link
              key={tool.path}
              to={tool.path}
              className="lit group flex flex-col gap-5 rounded-3xl border border-border bg-surface p-6 transition-colors hover:border-accent/40"
            >
              <div>
                <h2 className="text-2xl font-bold tracking-tight">vs {tool.name}</h2>
                <p className="mt-1 text-muted">{tool.blurb}</p>
              </div>
              <dl className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1 rounded-md bg-surface-2 p-3">
                  <dt className="text-sm text-muted">{tool.name}</dt>
                  <dd className="font-medium text-balance">{tool.theirPrice}</dd>
                </div>
                <div className="flex flex-col gap-1 rounded-md border border-accent/30 bg-accent/5 p-3">
                  <dt className="text-sm text-muted">EliLink</dt>
                  <dd className="font-medium text-balance">{tool.ourPrice}</dd>
                </div>
              </dl>
              <span className="mt-auto inline-flex items-center gap-1.5 font-medium text-accent">
                Ver comparação
                <ArrowRight
                  size={16}
                  className="transition-transform group-hover:translate-x-0.5"
                />
              </span>
            </Link>
          ))}
        </FrameSection>
        <FrameSection className="items-start gap-3">
          <h2 className="text-xl font-bold tracking-tight">Não está na lista?</h2>
          <p className="text-muted">
            Conte qual ferramenta você está deixando e vamos adicioná-la.{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="text-accent hover:underline">
              Escreva para o suporte
            </a>
            .
          </p>
        </FrameSection>
      </FramedSections>
    </MarketingPage>
  );
}
export function ComparePage() {
  return <CompareIndex />;
}
export function BitlyAlternativePage() {
  return <AlternativePage data={ALTERNATIVES.bitly} />;
}
export function RebrandlyAlternativePage() {
  return <AlternativePage data={ALTERNATIVES.rebrandly} />;
}
export function DubAlternativePage() {
  return <AlternativePage data={ALTERNATIVES.dub} />;
}
export function ShortIoAlternativePage() {
  return <AlternativePage data={ALTERNATIVES.shortio} />;
}
export function TinyUrlAlternativePage() {
  return <AlternativePage data={ALTERNATIVES.tinyurl} />;
}
export function FlowcodeAlternativePage() {
  return <AlternativePage data={ALTERNATIVES.flowcode} />;
}
export function QrCodeMonkeyAlternativePage() {
  return <QrAlternativePage />;
}
