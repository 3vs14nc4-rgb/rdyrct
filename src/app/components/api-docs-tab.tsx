import {
  IconBook,
  IconKey,
  IconPlugConnected,
  IconRoute,
  IconShieldLock,
} from "@tabler/icons-react";
import { Helptip } from "../ui/misc";

const ROUTES: [string, string][] = [
  ["GET /api/user", "Você, suas organizações e papéis"],
  ["GET /api/orgs/:orgId/links", "Listar e buscar links"],
  ["POST /api/orgs/:orgId/links", "Criar link (destination, slug, title, domainId)"],
  ["PATCH /api/orgs/:orgId/links/:linkId", "Editar destino e título"],
  ["DELETE /api/orgs/:orgId/links/:linkId", "Apagar link"],
  ["GET /api/orgs/:orgId/stats", "Estatísticas da organização"],
  ["GET /api/orgs/:orgId/domains", "Domínios próprios"],
  ["GET /api/orgs/:orgId/categories", "Categorias"],
  ["POST /api/orgs/:orgId/invites", "Convidar pessoa pra equipe"],
];

const TOOLS = [
  "create_link",
  "update_link",
  "delete_link",
  "list_links",
  "get_link_stats",
  "get_org_stats",
  "get_plan_usage",
  "invite_member",
  "list_categories",
  "list_domains",
  "generate_qr_code",
];

function Card({
  icon: Icon,
  title,
  helptip,
  children,
}: {
  icon: typeof IconBook;
  title: string;
  helptip: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-surface p-4 smooth-shadow-ring-xs sm:p-5">
      <h3 className="flex items-center gap-2 text-sm font-semibold whitespace-nowrap">
        <Icon size={16} aria-hidden className="shrink-0 text-accent" />
        <span className="truncate">{title}</span>
        <Helptip text={helptip} label={`Ajuda: ${title}`} />
      </h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function ApiDocsTab() {
  const origin = window.location.origin;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card
        icon={IconKey}
        title="Acesso"
        helptip="A chave age como você, com seu papel em cada organização. Guarde como senha."
      >
        <ul className="flex flex-col gap-2 text-sm text-muted">
          <li className="truncate">
            Base: <code className="text-text">{origin}/api</code>
          </li>
          <li className="truncate">
            Cabeçalho: <code className="text-text">Authorization: Bearer &lt;chave&gt;</code>
          </li>
          <li>Sem chave ou com chave revogada: 401 “Você não entrou”.</li>
          <li>Erro sempre em português, sem detalhe interno.</li>
        </ul>
      </Card>

      <Card
        icon={IconShieldLock}
        title="Limites"
        helptip="Passou do limite, a API responde 429 e diz quando tentar de novo."
      >
        <ul className="flex flex-col gap-2 text-sm text-muted">
          <li>Escrita: 90/min no plano grátis, 300/min nos pagos.</li>
          <li>Domínios: 30/min · Logo de QR: 20/min.</li>
          <li>Corpo grande demais: 413, sem processar.</li>
          <li>Papel e plano são conferidos no servidor, sempre.</li>
        </ul>
      </Card>

      <Card
        icon={IconRoute}
        title="Rotas principais"
        helptip="Troque :orgId pelo id da organização, que GET /api/user devolve."
      >
        <ul className="flex flex-col divide-y divide-border/60">
          {ROUTES.map(([route, what]) => (
            <li key={route} className="py-2">
              <code className="block truncate text-xs font-semibold">{route}</code>
              <span className="block truncate text-xs text-muted">{what}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card
        icon={IconPlugConnected}
        title="MCP"
        helptip="Servidor MCP pra assistente de IA, com OAuth ou a mesma chave de API."
      >
        <p className="truncate text-sm text-muted">
          Endereço: <code className="text-text">{origin}/api/mcp</code>
        </p>
        <p className="mt-2 text-xs text-muted">
          Gere a chave e copie a configuração pronta na aba MCP. Ferramentas:
        </p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {TOOLS.map((tool) => (
            <li
              key={tool}
              className="rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[11px] whitespace-nowrap"
            >
              {tool}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
