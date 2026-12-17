// fallow-ignore-file code-duplication -- legal sections share structural patterns
import { SUPPORT_EMAIL, GITHUB_URL } from "../ui/footer";
import { BUSINESS } from "@/shared/business";
import { LegalPageLayout } from "../components/legal-page-layout";
import { WebMcpMarketingTools } from "../components/webmcp-marketing-tools";
import { useSeo } from "../lib/seo";
import { useMarketingScroll } from "../lib/marketing-scroll";
import { useAudience } from "../lib/audience";
import { PLAN_LIMITS } from "@/shared/types";
import { exactCount } from "@/shared/click-usage";

// main.tsx names this export as a string, for lazyRouteComponent, which
// static analysis can't follow.
// fallow-ignore-next-line unused-export
export function TermsPage() {
  const { authed } = useAudience();
  useSeo("/terms");
  useMarketingScroll();
  return (
    <LegalPageLayout
      authed={authed}
      title="Termos de serviço"
      intro="Estes termos regem seu uso do EliLink. Ao criar uma conta ou usar o serviço, você concorda com eles. Última atualização: 6 de novembro de 2026."
    >
      <WebMcpMarketingTools />

      <section>
        <h2 className="mb-2 font-bold">Aceitação dos termos</h2>
        <p className="text-muted">
          Ao acessar ou usar o EliLink, você concorda em ficar vinculado a estes termos. Se não
          concordar, não use o serviço.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Uso aceitável</h2>
        <p className="text-muted">
          Você não pode usar o EliLink para criar links ilegais, maliciosos ou usados para phishing,
          distribuição de malware, spam ou outros fins abusivos, nem links que imitem outra marca
          para coletar pagamentos ou credenciais. Reservamo-nos o direito de desativar qualquer link
          ou conta que viole esta política.
        </p>
        <p className="mt-2 text-muted">
          Podemos pausar links que tenhamos motivo para achar que quebram esta regra. Uma pausa não
          é um veredito: dizemos o motivo ao dono e restauramos os links se estivermos errados.
          Também podemos bloquear um host de destino para que não receba links e, quando banimos uma
          conta, suspendemos as organizações dela e as excluímos 90 dias depois, a menos que
          levantemos o banimento antes.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Denúncia de abuso e recursos</h2>
        <p className="text-muted">
          Para denunciar um link, use o{" "}
          <a href="/report" className="text-accent hover:underline">
            formulário de denúncia
          </a>
          . Analisamos as denúncias e agimos nas que quebram estes termos. Uma denúncia sozinha
          nunca suspende um link. No plano gratuito, ela primeiro mostra um aviso aos visitantes, e
          o link continua funcionando. Quando pausamos ou suspendemos seus links, enviamos o motivo
          por e-mail. Para recorrer, escreva para{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-accent hover:underline">
            {SUPPORT_EMAIL}
          </a>{" "}
          com o nome da sua organização e para que serve o link, e vamos analisar assim que
          pudermos.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Contas e organizações</h2>
        <p className="text-muted">
          Você é responsável por manter a segurança da sua conta e pela atividade que acontece nas
          organizações das quais é dono ou administrador. Os donos de organizações são responsáveis
          pelas ações dos membros delas.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Planos e cobrança</h2>
        <p className="text-muted">
          Os planos pagos são cobrados pela Polar, nosso comerciante registrado. As assinaturas se
          renovam automaticamente até serem canceladas, e você pode gerenciar ou cancelar seu plano
          a qualquer momento em Plano. O EliLink também é de código aberto sob a licença MIT; você
          pode hospedá-lo por conta própria a partir do{" "}
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="text-accent hover:underline"
          >
            repositório público
          </a>
          , caso em que estes termos do serviço hospedado não se aplicam e o suporte é prestado
          apenas pelo GitHub, na medida do possível.
        </p>
        <p className="mt-2 text-muted">
          Os links continuam redirecionando, não importa quantos cliques recebam. Cada plano
          registra um número definido de cliques por mês para cada organização (
          {exactCount(PLAN_LIMITS.free.trackedClicks)} no Free,{" "}
          {exactCount(PLAN_LIMITS.hobby.trackedClicks)} no Hobby,{" "}
          {exactCount(PLAN_LIMITS.pro.trackedClicks)} no Pro). Passando disso, o restante dos
          cliques daquele mês não é registrado nas estatísticas; os links em si continuam
          funcionando.
        </p>
        <p className="mt-2 text-muted">
          Todo plano inclui uma organização. Limites maiores estão disponíveis mediante acordo
          conosco. Se você mudar para um plano menor, não excluímos nada: o que não couber mais vira
          somente leitura, e domínios personalizados acima do limite continuam funcionando por 30
          dias. Códigos de desconto valem na finalização da compra, nos termos mostrados com o
          código. Reembolsos e seu direito de desistir de uma compra são tratados pela Polar
          conforme os termos dela para compradores.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Serviço fornecido "como está"</h2>
        <p className="text-muted">
          O EliLink é fornecido "como está" e "conforme disponível", sem garantias de nenhum tipo.
          Na máxima medida permitida por lei, não somos responsáveis por danos indiretos,
          incidentais ou consequenciais decorrentes do seu uso do serviço.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Encerramento</h2>
        <p className="text-muted">
          Você pode parar de usar o EliLink e excluir sua conta a qualquer momento. Podemos
          suspender ou encerrar o acesso de contas que violem estes termos.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Lei aplicável</h2>
        <p className="text-muted">
          Estes termos são regidos pelas leis da Itália, sem considerar regras de conflito de leis.
          Nada aqui limita direitos obrigatórios do consumidor que você possa ter conforme a lei do
          seu país de residência.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Mudanças nestes termos</h2>
        <p className="text-muted">
          Podemos atualizar estes termos de tempos em tempos. Continuar usando o EliLink depois que
          as mudanças entrarem em vigor significa aceitar os termos revisados.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Contato</h2>
        <p className="text-muted">
          O EliLink é operado por {BUSINESS.name}, {BUSINESS.address}, P.IVA {BUSINESS.vatNumber}.
          Dúvidas sobre estes termos podem ser enviadas para{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-accent hover:underline">
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </section>
    </LegalPageLayout>
  );
}
