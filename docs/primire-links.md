# EliLink (fork)

Instância própria em https://links.primire.com.br, cadastro fechado
(superadmin e quem tem convite aberto entram), login por e-mail, convite
por link copiável sem depender de e-mail, logo de QR guardada no KV
(máximo 256 KB) enquanto o R2 não estiver ligado.

## Ativar links.lacolmeia.com.br (preparado, aguardando o domínio)

Quando lacolmeia.com.br entrar na mesma conta Cloudflare:

1. Adicionar a rota no `wrangler.jsonc`, ao lado da atual:
   `{ "pattern": "links.lacolmeia.com.br", "custom_domain": true }`
2. Redeploy pelo mesmo caminho MCP em lote.
3. No painel, em Domínios, adicionar `links.lacolmeia.com.br` na
   organização da LaColmeia e tornar padrão para links novos.
4. Prova: criar link de teste no domínio novo, conferir o redirect e apagar.

Nada disso muda links.primire.com.br: os dois domínios convivem no mesmo
Worker, cada organização escolhe o seu padrão.

## Integração Cloudflare (admin)

Plataforma → Cloudflare mostra zona, DNS do links, Worker, D1, KV, filas,
Workflows, rate limit e tráfego da zona quando a API permite. O token fica
só no secret `CF_API_TOKEN` do Worker (com `CF_ZONE_ID`); nunca vai pro
código, chat ou tela. Sem token, o painel declara o que falta e o resto
funciona. No Free não há custo novo; analytics da zona pode exigir
permissão extra no token (Zone Analytics Read).

## Servidor MCP

Endereço: `https://links.primire.com.br/api/mcp`. Duas entradas: OAuth
pelo assistente, ou chave de API gerada em API → MCP → "Gerar chave MCP"
(configuração pronta pra copiar, revogável na mesma tela). A chave age
como a pessoa, com o papel dela na organização.

Ferramentas: `create_link`, `update_link`, `delete_link`, `list_links`,
`get_link_stats`, `get_org_stats`, `get_plan_usage`, `invite_member`,
`list_categories`, `list_domains`, `generate_qr_code`.
