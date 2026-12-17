import { Button } from "../ui/button";
import { Copy } from "../ui/icons";
import { copyToClipboard } from "../lib/clipboard";
import { useMcpUrl } from "../lib/mcp-url";
import { useToast } from "../ui/toast";

// The prompt covers both paths a client can take, since the agent won't know which applies:
// OAuth, or a minted API key as a bearer header.
function agentPrompt(url: string) {
  const apiKeysUrl = `${window.location.origin}/api-keys`;
  return `Conecte o servidor MCP do EliLink a esta ferramenta.

URL do servidor: ${url}

É um servidor MCP remoto via HTTP streamable com suporte a OAuth 2.1, então a maioria dos clientes MCP atuais consegue adicioná-lo só com a URL e cuida do login sozinha.

1. Encontre onde esta ferramenta gerencia servidores MCP (ou "conectores").
2. Se ela aceita um servidor remoto com login próprio, adicione um com a URL acima. Por exemplo, no Claude Code: \`claude mcp add --transport http EliLink ${url}\`.
3. Se ela só aceita um token bearer fixo, peça para eu criar uma chave de API em ${apiKeysUrl} e configure o servidor com a URL acima e o cabeçalho \`Authorization: Bearer <a chave>\`.
4. Se você não encontrar a configuração, me diga exatamente qual menu ou arquivo editar, em vez de adivinhar.

Confirme quando estiver conectado.`;
}

export function McpAgentPromptButton() {
  const toast = useToast();
  const url = useMcpUrl();
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => void copyToClipboard(agentPrompt(url), toast).catch(() => {})}
      className="shrink-0"
    >
      <Copy size={14} /> Copiar prompt
    </Button>
  );
}
