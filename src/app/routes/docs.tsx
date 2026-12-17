/** Chapters behind anchors rather than separate pages; split when one more makes the page too long (#133). */
import type { ReactNode } from "react";
import { LazyMotion, MotionConfig, domAnimation } from "motion/react";
import { highlight, type LanguageName } from "sugar-high";
import { useSeo } from "../lib/seo";
import { useMarketingScroll } from "../lib/marketing-scroll";
import { useAudience } from "../lib/audience";
import { LandingHeader } from "../components/landing-header";
import { PageHero } from "../components/marketing-kit";
import { WebMcpMarketingTools } from "../components/webmcp-marketing-tools";
import { Footer } from "../ui/footer";
import { MarketingLink } from "../components/marketing-link";
import { Table, Th, Td } from "../ui/misc";
import { McpAgentPromptButton } from "../components/mcp-setup-prompt";
import { CopyButton } from "../ui/copy-button";
import { copyToClipboard } from "../lib/clipboard";
import { useToast } from "../ui/toast";
import { useMcpUrl } from "../lib/mcp-url";
import { ELILINK_SITE } from "@/shared/site";
import { PLAN_LIMITS } from "@/shared/types";

function CodeBlock({
  children,
  lang = "plaintext",
  mcpUrl,
}: {
  children: string;
  lang?: LanguageName;
  mcpUrl?: "endpoint" | "setup";
}) {
  const toast = useToast();
  const html = highlight(children, { lang });
  return (
    <div className="group relative">
      <pre className="overflow-x-auto rounded-lg bg-surface-2 p-4 font-mono text-xs leading-relaxed">
        {/* eslint-disable-next-line react-doctor/dangerous-html-sink -- our
            own literal string above, run through sugar-high, which produces
            markup rather than text; nothing here is user input. */}
        {mcpUrl ? (
          <code data-mcp-url={mcpUrl}>{children}</code>
        ) : (
          <code dangerouslySetInnerHTML={{ __html: html }} />
        )}
      </pre>
      <div className="absolute top-2 right-2 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
        <CopyButton
          text={children}
          label="Copiar código"
          onCopy={(text) => copyToClipboard(text, toast)}
        />
      </div>
    </div>
  );
}

function Chapter({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      id={id}
      className="scroll-mt-20 border-t border-border py-10 first:border-t-0 first:pt-0"
    >
      <h2 className="mb-4 text-lg font-bold">{title}</h2>
      <div className="flex flex-col gap-4 text-sm">{children}</div>
    </section>
  );
}

const CHAPTERS = [
  { id: "api", label: "REST API" },
  { id: "mcp", label: "Servidor MCP" },
  ...(ELILINK_SITE ? [{ id: "domains", label: "Domínios personalizados" }] : []),
];

function ChapterNav({ className, pills }: { className?: string; pills?: boolean }) {
  return (
    <nav className={className}>
      {CHAPTERS.map((chapter) =>
        pills ? (
          <MarketingLink
            key={chapter.id}
            to="/docs"
            hash={chapter.id}
            className="rounded-full border border-border px-3 py-1 text-xs text-muted hover:border-accent hover:text-text"
          >
            {chapter.label}
          </MarketingLink>
        ) : (
          <MarketingLink
            key={chapter.id}
            to="/docs"
            hash={chapter.id}
            className="block rounded px-2 py-1 text-sm text-muted hover:bg-surface-2 hover:text-text"
          >
            {chapter.label}
          </MarketingLink>
        ),
      )}
    </nav>
  );
}

interface Tool {
  name: string;
  does: string;
  role: string;
}

const TOOLS: Tool[] = [
  {
    name: "create_link",
    does: "Encurta uma URL, opcionalmente com um slug escolhido ou domínio personalizado",
    role: "member",
  },
  {
    name: "update_link",
    does: "Aponta um link existente (achado pelo slug ou destino) para um novo destino ou título",
    role: "member",
  },
  { name: "delete_link", does: "Exclui um link, achado pelo slug ou destino", role: "member" },
  {
    name: "list_links",
    does: "Busca ou lista os links de uma organização com contagens de cliques",
    role: "viewer",
  },
  {
    name: "get_link_stats",
    does: "Cliques, países, origens e dispositivos de um link",
    role: "viewer",
  },
  {
    name: "get_org_stats",
    does: "Totais, links principais e links sem cliques em 30 dias",
    role: "viewer",
  },
  {
    name: "get_plan_usage",
    does: "O limite de links da organização e quanto dele é usado",
    role: "viewer",
  },
  { name: "invite_member", does: "Convida alguém para a organização por e-mail", role: "admin" },
  {
    name: "generate_qr_code",
    does: "Um código QR simples (PNG) para qualquer URL, sem precisar de organização",
    role: "none",
  },
];

// main.tsx names this export as a string, for lazyRouteComponent, which
// static analysis can't follow.
// fallow-ignore-next-line unused-export
export function DocsPage() {
  const { authed } = useAudience();
  const endpoint = useMcpUrl();
  useSeo("/docs");
  useMarketingScroll();

  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation}>
        <div className="page-column">
          <WebMcpMarketingTools />
          <LandingHeader authed={authed} />

          <main className="pb-4">
            <PageHero
              title="Documentação para desenvolvedores"
              intro="A API REST e o servidor MCP: como autenticar e o que cada um pode fazer. Os dois são grátis em todos os planos."
            />

            <div className="mt-12 flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-12">
              <ChapterNav pills className="flex flex-wrap gap-2 lg:hidden" />

              <aside className="hidden w-40 shrink-0 lg:block">
                <ChapterNav className="sticky top-20 flex flex-col gap-0.5" />
              </aside>

              <div className="min-w-0 flex-1">
                <Chapter id="api" title="REST API">
                  <p>
                    Toda rota de organização em <code className="font-mono">/api/orgs/:orgId</code>{" "}
                    responde a uma chave de API do mesmo jeito que responde a um navegador
                    conectado: criar, ler, atualizar e excluir links, ler estatísticas de cliques,
                    gerenciar domínios e membros. Uma chave age como a conta que a criou, em todas
                    as organizações das quais essa conta faz parte, com a função que ela tem em cada
                    uma.
                  </p>

                  <h3 className="mt-2 font-bold">Obtendo uma chave</h3>
                  <p>
                    Conectado, crie uma para uma organização sua em{" "}
                    <a href="/api-keys" className="text-accent hover:underline">
                      Chaves de API
                    </a>
                    , ou diretamente:{" "}
                    <code className="font-mono">POST /api/orgs/:orgId/api-keys</code> com{" "}
                    <code className="font-mono">{`{"name": "..."}`}</code>. A resposta traz a chave
                    bruta uma única vez.
                  </p>
                  <p>
                    Revogue uma com{" "}
                    <code className="font-mono">DELETE /api/orgs/:orgId/api-keys/:keyId</code>. A
                    próxima solicitação de uma chave revogada recebe um 401 na hora, onde quer que
                    ela seja usada.
                  </p>

                  <h3 className="mt-2 font-bold">Autenticando uma solicitação</h3>
                  <CodeBlock>{`GET /api/orgs/org_id/links
Authorization: Bearer EliLink_live_...`}</CodeBlock>
                  <p>
                    A chave resolve para a sua conta, então a verificação de função usual se aplica:
                    ler precisa de pelo menos <code className="font-mono">viewer</code>, a maioria
                    das escritas precisa de <code className="font-mono">member</code>. Os limites do
                    plano continuam valendo por baixo, do mesmo jeito que no aplicativo.
                  </p>
                </Chapter>

                <Chapter id="mcp" title="Servidor MCP">
                  <p>
                    Um{" "}
                    <a
                      href="https://modelcontextprotocol.io"
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent hover:underline"
                    >
                      MCP
                    </a>{" "}
                    hospedado, para os conectores de um chatbot de IA. Ele responde a OAuth, que é o
                    jeito de usá-lo: sem chave para copiar ou perder, e todo cliente MCP atual o
                    suporta.
                  </p>

                  <h3 className="mt-2 font-bold">Endpoint</h3>
                  <CodeBlock mcpUrl="endpoint">{endpoint}</CodeBlock>
                  <p>
                    Um endereço, sem estado: nada para estabelecer antes de chamar uma ferramenta,
                    nada para carregar entre chamadas.
                  </p>

                  <h3 className="mt-2 font-bold">OAuth</h3>
                  <p>
                    O EliLink é um servidor de autorização OAuth 2.1 completo para este endpoint:
                    aponte um cliente MCP para ele e ele descobre o fluxo sozinho a partir de{" "}
                    <code className="font-mono">/.well-known/oauth-protected-resource/api/mcp</code>
                    . Entrar mostra uma tela de consentimento nomeando o cliente e o que ele está
                    pedindo; revogue a qualquer momento na aba MCP da página{" "}
                    <a href="/api-keys" className="text-accent hover:underline">
                      API
                    </a>
                    .
                  </p>
                  <p>
                    A identidade do cliente é uma URL (um{" "}
                    <a
                      href="https://better-auth.com/docs/plugins/cimd"
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent hover:underline"
                    >
                      Client ID Metadata Document
                    </a>
                    ), não um id pré-registrado: clientes MCP atuais cuidam disso automaticamente.
                    Ou peça ao seu agente para configurar para você:
                  </p>
                  <div>
                    <McpAgentPromptButton />
                  </div>

                  <h3 className="mt-2 font-bold">Requisitos de acesso</h3>
                  <p>
                    Qualquer conta EliLink funciona, em qualquer plano. Entre com OAuth ou
                    autentique com uma chave de API, sem região nem aprovação extra. Uma chamada de
                    ferramenta só pode ver ou mudar o que a conta conectada tem permissão: ler
                    precisa de pelo menos a função <code className="font-mono">viewer</code> na
                    organização, a maioria das escritas precisa de{" "}
                    <code className="font-mono">member</code>. O que uma ferramenta pode fazer é
                    limitado pelos limites do plano da organização (links, domínios, membros), os
                    mesmos limites que valem no próprio aplicativo.
                  </p>

                  <h3 className="mt-2 font-bold">Ferramentas</h3>
                  <Table>
                    <thead>
                      <tr>
                        <Th>Ferramenta</Th>
                        <Th>O que faz</Th>
                        <Th>Função mínima</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {TOOLS.map((tool) => (
                        <tr key={tool.name}>
                          <Td className="font-mono">{tool.name}</Td>
                          <Td className="text-muted">{tool.does}</Td>
                          <Td>
                            {{
                              member: "membro",
                              viewer: "visualizador",
                              admin: "administrador",
                              none: "nenhuma",
                            }[tool.role] ?? tool.role}
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                  <p>
                    Toda ferramenta, exceto <code className="font-mono">generate_qr_code</code>,
                    aceita um <code className="font-mono">org_id</code> opcional. Se ficar de fora,
                    ela assume sua única organização e pergunta qual você quer dizer se fizer parte
                    de mais de uma.
                  </p>

                  <h3 className="mt-2 font-bold">Exemplos de pedidos</h3>
                  <p>Depois de conectado, um assistente pode agir nestes diretamente:</p>
                  <ul className="list-disc pl-5 text-muted">
                    <li>
                      "Encurte esta URL e marque como 'lancamento':
                      https://exemplo.com.br/blog/post"
                    </li>
                    <li>"Faça um código QR para nossa página de cardápio"</li>
                    <li>"Quantos cliques meu link 'lancamento' recebeu, por país?"</li>
                    <li>"Quantos links meu plano permite, e quantos restam?"</li>
                    <li>"Convide joana@empresa.com.br para minha organização como membro"</li>
                  </ul>

                  <h3 className="mt-2 font-bold">Chave de API (alternativa ao OAuth)</h3>
                  <p>
                    Para um cliente que aceita um token bearer estático em vez de fazer OAuth
                    sozinho, use uma{" "}
                    <a href="/api-keys" className="text-accent hover:underline">
                      chave de API
                    </a>{" "}
                    do mesmo jeito que a API REST acima:
                  </p>
                  <CodeBlock mcpUrl="setup">{`URL: ${endpoint}
Header: Authorization: Bearer YOUR_API_KEY`}</CodeBlock>
                  <CodeBlock>{`POST /api/mcp
Authorization: Bearer EliLink_live_...
Content-Type: application/json
Accept: application/json, text/event-stream`}</CodeBlock>
                  <CodeBlock lang="json">{`{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "create_link",
    "arguments": { "destination": "https://exemplo.com.br/blog/post" }
  }
}`}</CodeBlock>
                </Chapter>

                {ELILINK_SITE && (
                  <Chapter id="domains" title="Domínios personalizados">
                    <p>
                      Domínios personalizados vêm com os planos pagos: {PLAN_LIMITS.hobby.domains}{" "}
                      no Hobby, {PLAN_LIMITS.pro.domains} no Pro. O plano gratuito usa o domínio
                      compartilhado.
                    </p>
                    <ol className="list-decimal pl-5 text-muted">
                      <li>
                        Um dono ou administrador adiciona um nome de host seu, como{" "}
                        <code className="font-mono">go.suamarca.com</code>, na página{" "}
                        <a href="/domains" className="text-accent hover:underline">
                          Domínios
                        </a>
                        .
                      </li>
                      <li>
                        No provedor de DNS do domínio, adicione um CNAME de{" "}
                        <code className="font-mono">go.suamarca.com</code> para{" "}
                        <code className="font-mono">links.primire.com.br</code> (a página Domínios
                        também mostra). Nada para configurar na Cloudflare.
                      </li>
                      <li>
                        O EliLink vê o registro, geralmente em minutos, e emite o certificado TLS.
                        Depois, os links nesse domínio aceitam qualquer slug que você escolher.
                      </li>
                    </ol>
                    <p>Os mesmos passos pela API REST, com a chave de um administrador:</p>
                    <CodeBlock>{`POST /api/orgs/:orgId/domains
{"hostname": "go.suamarca.com"}

GET /api/orgs/:orgId/domains/:id/records`}</CodeBlock>
                  </Chapter>
                )}
              </div>
            </div>
          </main>

          <Footer />
        </div>
      </LazyMotion>
    </MotionConfig>
  );
}
