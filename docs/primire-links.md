# Primire Links (fork)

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
