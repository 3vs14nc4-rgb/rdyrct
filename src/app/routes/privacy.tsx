// fallow-ignore-file code-duplication -- legal sections share structural patterns
import { SUPPORT_EMAIL } from "../ui/footer";
import { BUSINESS } from "@/shared/business";
import { CookieSettingsButton } from "../ui/consent-banner";
import { LegalPageLayout } from "../components/legal-page-layout";
import { WebMcpMarketingTools } from "../components/webmcp-marketing-tools";
import { useSeo } from "../lib/seo";
import { useMarketingScroll } from "../lib/marketing-scroll";
import { useAudience } from "../lib/audience";

// main.tsx names this export as a string, for lazyRouteComponent, which
// static analysis can't follow.
// fallow-ignore-next-line unused-export
export function PrivacyPage() {
  const { authed } = useAudience();
  useSeo("/privacy");
  useMarketingScroll();
  return (
    <LegalPageLayout
      authed={authed}
      title="Política de privacidade"
      intro="Esta política explica quais dados o EliLink coleta, por quê, a base legal disso e como você pode exercer seus direitos. Última atualização: 6 de novembro de 2026."
    >
      <WebMcpMarketingTools />

      <section>
        <h2 className="mb-2 font-bold">Controlador dos dados</h2>
        <p className="text-muted">
          O controlador dos dados do EliLink é <span className="text-text">{BUSINESS.name}</span>,{" "}
          {BUSINESS.address}, P.IVA {BUSINESS.vatNumber}. Para qualquer pedido ou dúvida sobre
          privacidade, fale com{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-accent hover:underline">
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Dados que coletamos</h2>
        <p className="text-muted">
          Coletamos o e-mail e o nome da sua conta, e as organizações, links, domínios e ajustes que
          você cria. Se você entrar com o Google, o Google nos informa seu e-mail e seu nome. Se
          você enviar uma foto de perfil ou um logotipo para seus códigos QR, guardamos a imagem. Se
          você conectar um assistente de IA ou criar uma chave de API, guardamos qual é o aplicativo
          ou a chave e quando foi usado pela última vez. Um arquivo que você importa de outro
          encurtador de links é lido no seu navegador, e só os links dele chegam até nós. Para as
          estatísticas de cliques dos seus links, guardamos apenas um país aproximado, o host de
          origem, o tipo de dispositivo e a data e hora de cada clique: explicitamente{" "}
          <span className="text-text">não</span> guardamos o endereço IP de quem clica nos seus
          links, a localização precisa dessas pessoas nem qualquer dado que permita rastreamento
          entre sites. Se você denunciar um link, guardamos o endereço denunciado, o motivo e a
          observação, e o e-mail que você decidir informar. Não guardamos seu endereço IP. Para
          diferenciar um denunciante de outro, mantemos um código feito a partir da sua conexão e
          daquele link, que não pode ser convertido de volta no seu endereço IP. Separadamente, se
          você aceitar as estatísticas no aviso de cookies, usamos o PostHog para entender como o
          próprio produto é usado: quais recursos você usa e eventos do aplicativo, como entrar ou
          criar um link, ligados ao e-mail e ao nome da sua conta. Desativamos a captura automática
          e a gravação de sessão, então o PostHog nunca grava o que você digita nem uma reprodução
          da sua tela. Nada é enviado ao PostHog, e nenhum cookie do PostHog é criado, a menos que
          você aceite. Até você responder ao aviso, alguns passos que você dá na página atual (como
          vê-la ou clicar em um botão) ficam na memória do seu navegador: aceitar os envia, com a
          hora em que aconteceram; recusar ou sair da página os descarta. Também usamos o Sentry
          para receber relatórios técnicos de erro do aplicativo. Esses relatórios incluem dados
          técnicos de diagnóstico, como o erro, o navegador e o caminho da página. Removemos os
          parâmetros de consulta da página antes de enviá-los. Se você optar por receber novidades
          do produto ou ofertas por e-mail, registramos em quais listas você entrou, quando e onde
          disse isso (ao configurar sua conta, no aplicativo ou em Ajustes).
        </p>
        <p className="mt-2 text-muted">
          Em links.primire.com.br, um contador de visualizações que nós mesmos operamos (Plausible)
          conta as visitas: a página, o site de onde você veio, seu navegador, o tipo de dispositivo
          e o país. Ele não cria cookie nem guarda endereço IP, então não consegue saber que duas
          visitas vieram da mesma pessoa. O rodapé da nossa página inicial mostra selos de Fazier,
          PeerPush, Launchstag e Better Launch que seu navegador carrega dos sites deles. Como
          qualquer imagem de outro site, essa solicitação informa a eles seu endereço IP e seu
          navegador.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Por que tratamos esses dados (base legal)</h2>
        <p className="text-muted">
          Conforme o GDPR, tratamos dados da conta e da organização para prestar o serviço em que
          você se cadastra (execução de um contrato), enviar e-mails transacionais, como códigos de
          verificação e convites para a equipe (contrato), e gerar estatísticas de cliques dos seus
          próprios links (nosso interesse legítimo em oferecer um produto útil). O cookie de sessão
          é estritamente necessário e não exige consentimento. Contamos as visitas às páginas com
          nosso próprio contador sem cookies, pelo nosso interesse legítimo em saber quais páginas
          as pessoas leem. As estatísticas de uso do produto pelo PostHog só funcionam com seu
          consentimento, dado ou retirado a qualquer momento pelo aviso de cookies. Reabra-o com{" "}
          <CookieSettingsButton className="text-accent hover:underline" />, aqui ou no rodapé de
          qualquer página pública. Perguntamos de novo depois de seis meses. Tratamos os relatórios
          técnicos de erro pelo Sentry pelo nosso interesse legítimo em manter o serviço seguro e
          confiável. O Sentry não cria cookie no EliLink. Conferimos para onde os links apontam na
          lista de sites inseguros do Google, pelo nosso interesse legítimo em manter phishing e
          malware fora do serviço. Quando você se cadastra, redefine uma senha, encurta um link na
          página inicial, monta um link UTM ou denuncia um link, o Cloudflare Turnstile lê sinais do
          seu navegador e da sua conexão para conferir se foi uma pessoa, e não um script, que
          enviou o formulário. Usamos isso pelo nosso interesse legítimo em manter cadastros
          automatizados e abusos fora do serviço. Só enviamos novidades do produto e ofertas para
          quem pediu (consentimento). Cada e-mail desse tipo tem um link que cancela sua inscrição
          na hora, e em Ajustes você pode ligar ou desligar cada lista a qualquer momento.
        </p>
      </section>

      {/* Addressable on its own: people and cookie-policy scanners look for a page about cookies.
         Splitting it would give two documents that drift apart. */}
      <section id="cookies">
        <h2 className="mb-2 font-bold">Cookies</h2>
        <p className="text-muted">
          O EliLink cria um cookie de sessão estritamente necessário para manter você conectado. Se
          você aceitar as estatísticas no aviso de cookies, o PostHog também cria um cookie para
          reconhecer você entre visitas; se você recusar ou ignorar o aviso, esse cookie nunca é
          criado. Sua resposta ao aviso fica guardada no armazenamento local do seu navegador por
          seis meses. O armazenamento local também guarda algumas coisas no seu próprio dispositivo
          para o site funcionar como você o deixou: seu tema, a organização que você abriu por
          último, os dados da sua conta para uma recarga desenhar o aplicativo na hora (apagados
          quando você sai), até onde você foi na configuração e, se a página inicial mostrou um
          desconto para você, que ela mostrou, para não mostrar de novo por 30 dias. Nada disso é
          enviado para ninguém. Não usamos cookies de publicidade de nenhum tipo.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Suboperadores</h2>
        <p className="text-muted">
          Contamos com um número pequeno de suboperadores para operar o serviço: Cloudflare
          (hospedagem, o banco de dados D1, o armazenamento KV, o armazenamento R2 para imagens
          enviadas e a verificação Turnstile nos formulários), Resend (e-mail da conta e novidades
          do produto ou ofertas, se você pediu), Polar (cobrança, atuando como comerciante
          registrado), PostHog, região da UE (estatísticas de uso do produto), Sentry (monitoramento
          técnico de erros) e Google (entrar com o Google, se você usar, e Web Risk). O Google
          recebe o endereço de destino de um link quando o link é criado ou editado, quando o
          conferimos de novo a cada semana e quando o tráfego dele dispara, e o confere na lista de
          sites inseguros do Google. Ele não recebe nada sobre você nem sobre quem clica no link.
          Alguns podem tratar dados fora da UE/EEE; quando isso acontece, as transferências são
          cobertas pelas salvaguardas adequadas, como as Cláusulas Contratuais Padrão da UE.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Retenção de dados</h2>
        <p className="text-muted">
          Mantemos os dados da conta e da organização enquanto sua conta estiver ativa. As
          estatísticas de cliques são mantidas por 400 dias e depois apagadas. O registro das suas
          escolhas de e-mail é mantido enquanto sua conta existir, para podermos mostrar quando você
          concordou ou recusou. Excluir sua conta (Ajustes → Excluir conta) remove seus dados
          pessoais em um prazo razoável; registros de cobrança podem ser mantidos quando a lei
          exigir.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Seus direitos</h2>
        <p className="text-muted">
          Você tem o direito de acessar, corrigir, exportar ou apagar seus dados, de se opor ao
          tratamento ou restringi-lo e de retirar o consentimento quando ele se aplicar. Você pode
          excluir sua conta e os dados dela a qualquer momento em Ajustes, ou falar conosco em{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-accent hover:underline">
            {SUPPORT_EMAIL}
          </a>
          . Se você estiver na UE, também tem o direito de apresentar uma reclamação a uma
          autoridade supervisora, na Itália, o Garante per la protezione dei dati personali.
        </p>
      </section>
    </LegalPageLayout>
  );
}
