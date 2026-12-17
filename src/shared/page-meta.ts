/** Shared so the Worker's HTML and the SPA's client-side navigation never drift. */
export interface PageMeta {
  title: string;
  description: string;
  markdown?: string;
}

export const PRERENDERED_PUBLIC_PATHS = new Set<string>([
  "/",
  "/pricing",
  "/qr-code-generator",
  "/utm-builder",
  "/branded-link-shortener",
  "/docs",
  "/roadmap",
  "/changelog",
  "/compare",
  "/bitly-alternative",
  "/rebrandly-alternative",
  "/dub-alternative",
  "/short-io-alternative",
  "/google-url-shortener",
  "/whatsapp-qr-code",
  "/vcard-qr-code",
  "/wifi-qr-code",
  "/qr-code-monkey-alternative",
  "/tinyurl-alternative",
  "/flowcode-alternative",
  "/privacy",
  "/terms",
  "/report",
]);

/** The client hook restores this on leaving a public page: "what the document arrived with" is wrong
 * for a visitor who arrived on the public page itself. */
export const DEFAULT_PAGE_META: PageMeta = {
  title: "EliLink — encurtador de links e gerador de QR codes",
  description:
    "Encurtador de links e gerador de QR codes para equipes: links com a sua marca no seu domínio e estatísticas de cliques sem guardar IP.",
};

export const PUBLIC_PAGE_META = {
  "/": {
    title: "EliLink — encurtador de links e gerador de QR codes",
    description:
      "Encurtador de links e gerador de QR codes para equipes: links com a sua marca no seu domínio e estatísticas de cliques sem guardar IP.",
    markdown: `# EliLink

O EliLink é um encurtador de links e gerador de QR codes para equipes. Crie links curtos num domínio que as pessoas reconhecem, faça QR codes com a sua marca e veja estatísticas de cliques que respeitam a privacidade.

## O que você pode fazer

- Encurte um link sem conta e depois crie uma conta para cuidar dele.
- Use um domínio próprio para links com a palavra final que você escolher.
- Faça QR codes com logo, cores, pontos arredondados e download em PNG ou SVG.
- Veja país, origem, tipo de aparelho e horário de cada clique. O EliLink nunca guarda um endereço IP.

## Começando

[Crie uma conta grátis](/signup) ou [compare os planos](/pricing). Você também pode [hospedar o EliLink na sua conta Cloudflare](https://github.com/baronunread/rdyrct).`,
  },
  "/qr-code-generator": {
    title: "Gerador de QR codes com logo — PNG e SVG, sem conta",
    description:
      "Crie um QR code personalizado de graça: seu logo, suas cores e download em PNG ou SVG. Sem cadastro, sem marca d'água, feito no navegador.",
    markdown: `# Gerador de QR codes

Crie um QR code para um link ou qualquer texto. Adicione seu logo, escolha cores e estilos de ponto e baixe um PNG ou SVG. Este gerador de QR codes funciona no seu navegador, sem conta e sem marca d'água.

## Como criar um QR code

1. Digite um link ou texto no gerador.
2. Escolha o estilo dos pontos e as cores, e adicione um logo se quiser.
3. Baixe o código pronto em PNG ou SVG.

## Downloads em PNG e SVG

PNG é uma imagem de tamanho fixo para sites, documentos, e-mail e slides. SVG é um arquivo vetorial que continua nítido quando a gráfica amplia para um cartaz ou embalagem. Abra o arquivo baixado no tamanho final e escaneie com o celular antes de imprimir uma tiragem grande.

## QR codes estáticos e rastreamento

Este gerador cria QR codes estáticos: o link ou texto fica guardado no próprio desenho. O código não vence e não tem limite de escaneadas, mas mudar o destino significa criar um código novo. Para medir as escaneadas ou mudar para onde o código leva depois, crie um QR code para um link curto que você controla. O link curto conta as visitas e o QR code continua o mesmo.

O QR code e o logo opcional são processados no seu navegador. O EliLink não recebe nem guarda o valor que você digita ou o logo que você escolhe.

[Abrir o gerador de QR codes](/qr-code-generator)`,
  },
  "/wifi-qr-code": {
    title: "Gerador de QR code Wi-Fi — compartilhe a senha do Wi-Fi, grátis",
    description:
      "Crie um QR code Wi-Fi que conecta na sua rede quando um visitante escaneia: nome, senha e segurança, mais o seu logo. Grátis, sem conta, feito no seu navegador.",
    markdown: `# Gerador de QR code Wi-Fi

Crie um QR code que conecta na sua rede Wi-Fi quando um visitante aponta a câmera do celular para ele. Digite o nome da rede, a senha e o tipo de segurança (WPA, WEP ou nenhuma) e baixe um PNG ou SVG. Sem conta, e a senha nunca sai do seu navegador.

O código guarda uma linha como \`WIFI:T:WPA;S:Cafe guests;P:password;;\`, que as câmeras do iPhone e do Android leem e oferecem para conectar. Mudou a senha, precisa de um código novo.

[Abrir o gerador de QR code Wi-Fi](/wifi-qr-code)`,
  },
  "/vcard-qr-code": {
    title: "Gerador de QR code vCard — QR code para cartões de visita, grátis",
    description:
      "Seus dados de contato num QR code vCard para cartão de visita: uma escaneada salva você nos contatos do celular. Grátis, sem conta, PNG ou SVG.",
    markdown: `# Gerador de QR code vCard para cartões de visita

Coloque seu nome, telefone, e-mail, empresa e site num QR code. Uma escaneada oferece salvar você como contato no iPhone e no Android. O código guarda um vCard 3.0 e é feito no seu navegador. Sem conta, sem marca d'água, sem vencimento.

[Abrir o gerador de QR code vCard](/vcard-qr-code)`,
  },
  "/whatsapp-qr-code": {
    title: "Gerador de QR code do WhatsApp — abra uma conversa com uma escaneada",
    description:
      "Crie um QR code do WhatsApp que abre uma conversa com o seu número e a mensagem já digitada. Grátis, sem conta, PNG ou SVG.",
    markdown: `# Gerador de QR code do WhatsApp

Crie um QR code que abre uma conversa no WhatsApp com o seu número, com uma mensagem opcional já digitada. O código guarda um link wa.me, então quem escaneia não precisa ter seu número salvo. Grátis, sem conta.

Para contar as escaneadas ou trocar o número depois, crie no EliLink um link curto para o endereço wa.me e um QR code para ele.

[Abrir o gerador de QR code do WhatsApp](/whatsapp-qr-code)`,
  },
  "/google-url-shortener": {
    title: "Encurtador de URL do Google (goo.gl) acabou: o que usar agora",
    description:
      "O que aconteceu com o goo.gl: links novos pararam em 2018 e os sem uso desligaram em 25 de agosto de 2025. O que ainda funciona e como migrar.",
    markdown: `# Encurtador de URL do Google (goo.gl): o que aconteceu e o que usar agora

Não dá mais para criar links goo.gl: o Google parou de aceitar links novos em 2018. Em 1º de agosto de 2025, ele disse que os links ainda em uso continuariam funcionando, e só parariam os links sem atividade no fim de 2024, que tinham mostrado o aviso "Este link deixará de funcionar em breve". Esses pararam em 25 de agosto de 2025. Os links que os próprios apps do Google criam, como os compartilhamentos do Maps, continuam funcionando.

## Migre seus links

1. Abra cada link goo.gl e anote para onde ele vai.
2. Crie um link curto novo para o mesmo lugar no EliLink, no seu domínio a partir de $4 por mês.
3. Troque o link antigo no seu site, perfis e documentos. Crie um QR code para qualquer material impresso.
4. Acompanhe os cliques por país, origem e aparelho.

Fontes: [Google, 1º de agosto de 2025](https://blog.google/technology/developers/googl-link-shortening-update/), [Google for Developers, 18 de julho de 2024](https://developers.googleblog.com/en/google-url-shortener-links-will-no-longer-be-available/).

[Criar conta grátis](/signup)`,
  },
  "/branded-link-shortener": {
    title: "Encurtador de URL personalizado — links no seu domínio",
    description:
      "Encurtador de URL para o seu domínio: links com a sua marca e as palavras que você escolher, TLS, QR codes e estatísticas. Grátis, pagos desde $4.",
    markdown: `# Encurtador de URL personalizado

Coloque links curtos no seu próprio domínio, como go.suaempresa.com/primavera, em vez do domínio genérico de um encurtador. As pessoas veem quem mandou o link antes de tocar nele.

## Configure em três passos

Os domínios próprios vêm nos planos pagos: 1 no Hobby ($4 por mês), 5 no Pro ($9 por mês). O plano grátis usa nosso domínio compartilhado. Um dono ou administrador adiciona o domínio.

1. Na página Domínios do EliLink, adicione um hostname seu, como go.suaempresa.com. O EliLink mostra o registro para adicionar.
2. No seu provedor de DNS, adicione um CNAME de go.suaempresa.com para links.primire.com.br. Nós vemos o registro, em geral em poucos minutos, e emitimos um certificado TLS.
3. Crie links com as palavras que você escolher. Cada um ganha um QR code e estatísticas de cliques por país, origem e aparelho.

## Quanto custa

- Grátis: domínio compartilhado do EliLink com palavras finais aleatórias. Sem domínio próprio.
- Hobby, $4 por mês: 1 domínio próprio, palavras finais à sua escolha, 500 links.
- Pro, $9 por mês: 5 domínios próprios, 3.000 links, 25 membros.

Vindo do Bitly, Rebrandly, Short.io ou Dub? Importe seus links e mantenha as mesmas URLs curtas no seu domínio. Links impressos no domínio do serviço antigo, como bit.ly, ficam com ele.

[Veja o EliLink comparado com o Rebrandly](/rebrandly-alternative) ou [crie uma conta grátis](/signup).`,
  },
  "/utm-builder": {
    title: "Gerador de UTM para o Google Analytics, grátis",
    description:
      "Um gerador de UTM grátis para o Google Analytics: marque um link ou centenas de uma vez, salve suas marcações como modelos e baixe um CSV. Sem cadastro.",
    markdown: `# Gerador de UTM

Um gerador de UTM e de URLs de campanha: adicione parâmetros UTM a um link para o Google Analytics e outras ferramentas saberem qual campanha mandou cada visitante. Preencha os campos, copie o link marcado ou encurte. Sem conta.

## Muitos links de uma vez

Escolha Muitos links, cole um endereço por linha e escolha os canais (newsletter, LinkedIn, Google Ads e outros). O gerador cria um link marcado para cada endereço e canal, até 500 de uma vez. Copie todos, ou baixe um CSV com cada marcação na sua coluna.

## Modelos

Salve as marcações que você reutiliza, como as da sua newsletter semanal, como modelo. Um clique preenche os cinco campos de novo. Os modelos ficam no seu navegador.

## Os parâmetros

- \`utm_source\`: de onde o visitante veio, como google ou newsletter. O Google Analytics 4 mostra como origem da sessão.
- \`utm_medium\`: o tipo de canal, como email, social, cpc, banner ou qr. Mídia da sessão.
- \`utm_campaign\`: o nome da campanha, para todos os links de uma campanha aparecerem juntos. Campanha da sessão.
- \`utm_term\`: a palavra-chave paga. A maioria dos links deixa de fora. Termo manual da sessão.
- \`utm_content\`: qual link, entre vários no mesmo lugar, foi clicado. Conteúdo do anúncio manual da sessão.
- \`utm_id\`: um ID de campanha, para casar com dados que você envia ao Google Analytics. ID da campanha da sessão. Adicione à mão.

O Google recomenda usar sempre origem, mídia e campanha. Um que faltar aparece como (not set).

## Mantenha uma grafia só por valor

Os valores UTM diferenciam maiúsculas de minúsculas. "Promocao-Primavera" e "promocao-primavera" aparecem como duas campanhas. Use minúsculas com um separador só em tudo; o gerador avisa quando um valor foge disso.

## Erros comuns

- Marcar links entre as suas próprias páginas. Marque só os links que trazem pessoas para o seu site.
- Misturar maiúsculas e minúsculas num mesmo valor.
- Deixar de fora origem, mídia ou campanha.
- Colocar dados pessoais, como um endereço de e-mail, numa marcação.

O link é montado no seu navegador. Nada do que você digita é enviado para lugar nenhum, a menos que você o encurte.

[Abrir o gerador de UTM](/utm-builder)`,
  },
  "/pricing": {
    title: "Preços do encurtador de links e gerador de QR codes — EliLink",
    description:
      "Planos Grátis, Hobby e Pro do EliLink: links curtos, domínios próprios, QR codes e estatísticas. Comece de graça ou hospede na Cloudflare.",
    markdown: `# Preços do EliLink

O EliLink é um encurtador de links e gerador de QR codes baseado em organizações, que roda inteiro na Cloudflare.

## Grátis: $0/mês

- 30 links
- 3 membros na equipe
- Estatísticas de cliques de 7 dias
- 5.000 cliques contados por mês
- QR codes simples
- Palavras finais aleatórias no domínio compartilhado
- 1 organização

[Criar conta grátis](/signup)

## Hobby: $4/mês

- 500 links
- 5 membros na equipe
- Estatísticas de cliques de 30 dias
- 50.000 cliques contados por mês
- QR codes com logo, cores e estilos de ponto
- 1 domínio próprio, com a palavra final que você escolher
- 1 organização

[Começar no Hobby](/signup?next=%2Fbilling%3Fplan%3Dhobby)

## Pro: $9/mês

- 3.000 links
- 25 membros na equipe
- Estatísticas de cliques de 365 dias
- 500.000 cliques contados por mês
- QR codes com logo, cores e estilos de ponto
- 5 domínios próprios, com a palavra final que você escolher
- 1 organização
- Suporte direto por e-mail

[Começar no Pro](/signup?next=%2Fbilling%3Fplan%3Dpro)

## Enterprise

Várias organizações, limites personalizados e tetos maiores, configurados à mão. Escreva para [suporte@primire.com.br](mailto:suporte@primire.com.br?subject=Enterprise).

## Hospedar por conta própria

O EliLink tem licença MIT. Implante na sua conta Cloudflare e defina seu próprio plano. Sem limites de plano e sem suporte direto por e-mail, pelo custo da sua fatura da Cloudflare.

[Leia o guia de implantação](https://github.com/baronunread/rdyrct)

## Observações

- A cobrança é por usuário, não por organização. Os limites de uma organização vêm do plano do dono dela.
- As palavras finais no domínio compartilhado são sempre aleatórias. Escolher a palavra final exige um domínio próprio.
- Os cliques são contados por organização por mês civil (UTC). Passada a contagem do plano, os links continuam redirecionando; só os cliques seguintes daquele mês deixam de ser registrados.
- As estatísticas de cliques nunca guardam um endereço IP.`,
  },
  "/docs": {
    title: "Documentação do EliLink para desenvolvedores — API REST e servidor MCP",
    description:
      "Como se autenticar na API REST e no servidor MCP do EliLink: chave de API, endpoints e ferramentas MCP. Grátis em todos os planos.",
    markdown: `# Documentação do EliLink para desenvolvedores

A API REST responde a uma chave de API. O servidor MCP responde a OAuth (recomendado) ou à mesma chave. Os dois são grátis em todos os planos.

## REST API

Toda rota de organização em \`/api/orgs/:orgId\` responde a uma chave do mesmo jeito que responde a um navegador conectado: criar, ler, atualizar e apagar links, ler as estatísticas de cliques, gerenciar domínios e membros. Uma chave age como a conta que a criou, em toda organização da qual essa conta faz parte, com o papel que ela tem em cada uma.

**Pegando uma chave**: conectado, crie uma para uma organização sua em [Chaves de API](/api-keys), ou diretamente: \`POST /api/orgs/:orgId/api-keys\` with \`{"name": "..."}\`. A resposta traz a chave pura uma única vez.

**Revogando uma**: \`DELETE /api/orgs/:orgId/api-keys/:keyId\`, ou pela mesma página. Vale na hora.

\`\`\`
GET /api/orgs/org_id/links
Authorization: Bearer EliLink_live_...
\`\`\`

## Servidor MCP

Um endpoint [MCP](https://modelcontextprotocol.io) hospedado em \`{{MCP_URL}}\`, sem estado, para os conectores de um chatbot de IA.

**OAuth (recomendado)**: o EliLink é um servidor de autorização OAuth 2.1 completo para este endpoint. Aponte um cliente MCP para a URL acima e ele descobre o fluxo sozinho a partir de \`/.well-known/oauth-protected-resource/api/mcp\`, sem chave para copiar ou perder. Revogue uma conexão a qualquer momento na aba MCP de [Chaves de API](/api-keys).

**Chave de API**: a mesma chave da API REST também funciona, com o mesmo cabeçalho.

Ferramentas: \`create_link\`, \`update_link\`, \`delete_link\`, \`list_links\`, \`get_link_stats\`, \`get_org_stats\`, \`get_plan_usage\`, \`invite_member\`, \`generate_qr_code\`. Toda ferramenta, menos a última, aceita um \`org_id\`, opcional, e assume sua única organização quando ele fica de fora.

\`\`\`
POST /api/mcp
Authorization: Bearer EliLink_live_...
Content-Type: application/json
Accept: application/json, text/event-stream

{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "create_link",
    "arguments": { "destination": "https://example.com/blog/post" }
  }
}
\`\`\`

## Domínios próprios

Em links.primire.com.br, os domínios próprios vêm nos planos pagos: 1 no Hobby, 5 no Pro. O plano grátis usa o domínio compartilhado.

1. Um dono ou administrador adiciona um hostname seu, como go.suamarca.com, na página [Domínios](/domains).
2. No provedor de DNS do domínio, adicione um CNAME de go.suamarca.com para links.primire.com.br (a página Domínios também mostra). Nada para configurar na Cloudflare.
3. O EliLink vê o registro, em geral em poucos minutos, e emite o certificado TLS. Aí os links nesse domínio aceitam a palavra final que você escolher.

Pela API REST: \`POST /api/orgs/:orgId/domains\` com \`{"hostname": "go.suamarca.com"}\`, depois \`GET /api/orgs/:orgId/domains/:id/records\` para ver o registro a adicionar.`,
  },
  "/changelog": {
    title: "Histórico de versões do EliLink — o que mudou em cada lançamento",
    description:
      "O que mudou em cada lançamento do EliLink: recursos novos, correções e o que a atualização significa para quem hospeda por conta própria.",
    markdown: `# Histórico de versões do EliLink

O que mudou em cada lançamento. O trabalho começou em julho de 2026, e a 1.0.0 saiu em 9 de outubro de 2026. O texto completo está no [CHANGELOG.md](https://github.com/baronunread/rdyrct/blob/main/CHANGELOG.md) do repositório, e cada mudança é um [pull request mesclado](https://github.com/baronunread/rdyrct/pulls?q=is%3Apr+is%3Amerged).

## 1.0.2 (2026-12-17)

Título, rótulo e botão em 1 linha só, ícone em todo botão de ação, formatação PT-BR centralizada e design system com tokens e componentes únicos.

## 1.0.1 (2026-12-17)

Cores novas, ECharts, português total, senha/validade/limite, destino quebrado, modelos, prévia social, lote, link-na-bio, aparelho/país, A/B, pixel, webhook, histórico, logs, cidades, categorias em todos os módulos, multi-domínios e multilinks por destino.

## 1.0.0 (2026-12-17)

EliLink 1.0 em links.primire.com.br: português, convite por link, logo no QR sem R2.

## Histórico anterior (2026-12-07)

No ar em links.primire.com.br. Links curtos no domínio compartilhado nunca são reutilizados, o gerador de UTM marca muitos links de uma vez, uma página de comparação com o Flowcode e descrições mais completas das ferramentas MCP.

## 1.2.0 (2026-11-09)

Um app novo em todas as telas, um fluxo de configuração que leva uma conta nova ao primeiro link, domínio e equipe, e e-mail que só vai para quem disse sim. Cada plano conta um número definido de cliques por mês, e os links continuam redirecionando.

## 1.1.0 (2026-10-23)

Traga seus links do Bitly, Short.io, Rebrandly ou Dub com as URLs curtas intactas. Sua cópia própria agora leva um comando ou um botão, e as chamadas de API demoram cerca de metade.

## 1.0.0 (2026-10-09)

Primeiro lançamento estável. O EliLink agora roda na sua conta Cloudflare com só dois segredos.`,
  },
  "/compare": {
    title: "Compare o EliLink com Bitly, Rebrandly, Dub, Short.io e TinyURL",
    description:
      "EliLink x Bitly, Rebrandly, Dub, Short.io e TinyURL: preço, domínios próprios, limites e estatísticas, e quando cada um é a melhor escolha.",
    markdown: `# Compare o EliLink com outros encurtadores de links

- [EliLink x Bitly](/bitly-alternative)
- [EliLink x Rebrandly](/rebrandly-alternative)
- [EliLink x Dub](/dub-alternative)
- [EliLink x Short.io](/short-io-alternative)
- [EliLink x TinyURL](/tinyurl-alternative)
- [EliLink x QR Code Monkey, QR.io e QR Code Generator Pro](/qr-code-monkey-alternative)
- [EliLink x Flowcode](/flowcode-alternative)

Cada página compara preço, domínios próprios, limites de links e histórico de estatísticas, e diz onde a outra ferramenta é a melhor escolha.`,
  },
  "/bitly-alternative": {
    title: "Alternativa ao Bitly: EliLink x Bitly, preços e limites",
    description:
      "EliLink x Bitly: quanto custa um domínio próprio em cada um, limites de links e estatísticas. Plano grátis, sem cartão.",
    markdown: `# Alternativa ao Bitly: EliLink x Bitly

O primeiro plano do Bitly com domínio próprio é o Growth, por $29 por mês na cobrança anual. O EliLink inclui um a partir de $4 por mês. Se você precisa de um contrato empresarial, o Bitly é a escolha mais segura.

Todo plano do EliLink inclui 1 organização; várias é o Enterprise.

[Comparar por completo](/bitly-alternative) ou [ver os preços do EliLink](/pricing).`,
  },
  "/rebrandly-alternative": {
    title: "Alternativa ao Rebrandly: EliLink x Rebrandly, preços e limites",
    description:
      "EliLink x Rebrandly: preços, domínios próprios e limites de links e QR codes. Comece de graça.",
    markdown: `# Alternativa ao Rebrandly: EliLink x Rebrandly

O plano grátis do Rebrandly inclui um domínio próprio e o do EliLink não. Passados os planos grátis, o EliLink custa menos: um domínio próprio a partir de $4 por mês.

Todo plano do EliLink inclui 1 organização; várias é o Enterprise.

[Comparar por completo](/rebrandly-alternative) ou [ver os preços do EliLink](/pricing).`,
  },
  "/dub-alternative": {
    title: "Alternativa ao Dub: EliLink x Dub, preços e limites",
    description:
      "EliLink contra Dub: preços dos planos, domínios próprios, limites de links e eventos, e quando o volume do Dub vale $90 por mês. Comece de graça, sem cartão.",
    markdown: `# Alternativa ao Dub: EliLink x Dub

A página de preços do Dub não lista plano grátis, e os planos dele começam em $90 por mês. O EliLink inclui um domínio próprio a partir de $4 por mês. Se você cria milhares de links por mês, o Dub foi feito para isso.

Todo plano do EliLink inclui 1 organização; várias é o Enterprise.

[Comparar por completo](/dub-alternative) ou [ver os preços do EliLink](/pricing).`,
  },
  "/short-io-alternative": {
    title: "Alternativa ao Short.io: EliLink x Short.io, preços e limites",
    description:
      "EliLink x Short.io: planos, domínios próprios e limites de links e cliques. Nunca guardamos o endereço IP de quem visita.",
    markdown: `# Alternativa ao Short.io: EliLink x Short.io

O Short.io ganha do EliLink em preço e no tamanho do plano grátis. O EliLink é a melhor escolha quando as estatísticas de cliques nunca podem guardar um endereço IP, ou quando você quer hospedar o código por conta própria.

Todo plano do EliLink inclui 1 organização; várias é o Enterprise.

[Comparar por completo](/short-io-alternative) ou [ver os preços do EliLink](/pricing).`,
  },
  "/qr-code-monkey-alternative": {
    title: "Alternativa ao QR Code Monkey: EliLink x QR.io e QR Code Generator Pro",
    description:
      "QR Code Monkey, QR.io e QR Code Generator Pro x EliLink: preços e quanto custa contar escaneadas. Gerador grátis, sem conta.",
    markdown: `# Alternativa ao QR Code Monkey

Para um código estático com seu logo, o QR Code Monkey e o [gerador de QR codes](/qr-code-generator) do EliLink são grátis e não pedem conta. O do EliLink não tem anúncios e não envia nada do que você digita para um servidor. Para contar escaneadas ou mudar um código depois de imprimir, o QR.io cobra $39.99 por mês ($350 por ano) pelo plano único dele, e o QR Code Generator Pro tem 14 dias de teste, depois de 2 a 250 códigos dinâmicos conforme o plano. O EliLink faz isso com um link curto, grátis para 30 links, com códigos com logo a partir de $4 por mês.

[Comparar por completo](/qr-code-monkey-alternative) ou [ver os preços do EliLink](/pricing).`,
  },
  "/flowcode-alternative": {
    title: "Alternativa ao Flowcode: EliLink x Flowcode, preços e limites",
    description:
      "EliLink x Flowcode: preços de QR codes, limites de códigos e escaneadas, e quando o Flowcode vale a pena. Comece de graça.",
    markdown: `# Alternativa ao Flowcode: EliLink x Flowcode

O plano grátis do Flowcode guarda 2 códigos, e o primeiro plano pago dele, Pro Plus, custa $25 por mês na cobrança anual por 50 códigos. O plano grátis do EliLink guarda 30 links, cada um com um QR code, e um domínio próprio começa em $4 por mês. Se você precisa de páginas de destino, integrações com CRM ou uma equipe empresarial, o Flowcode foi feito para isso.

[Comparar por completo](/flowcode-alternative) ou [ver os preços do EliLink](/pricing).`,
  },
  "/tinyurl-alternative": {
    title: "Alternativa ao TinyURL: EliLink x TinyURL, preços e limites",
    description:
      "EliLink x TinyURL: quanto custa um domínio com a sua marca em cada um e os limites de links e cliques. Comece de graça, sem cartão.",
    markdown: `# Alternativa ao TinyURL: EliLink x TinyURL

O TinyURL encurta um link de graça, sem conta. Os domínios com a sua marca e as estatísticas dele começam no Pro, por $9 por mês, com 125 links novos por mês. O EliLink inclui um domínio próprio e 30 dias de estatísticas de cliques a partir de $4 por mês.

[Comparar por completo](/tinyurl-alternative) ou [ver os preços do EliLink](/pricing).`,
  },
  "/roadmap": {
    title: "Roteiro do encurtador de links — o que o EliLink está construindo",
    description:
      "O que o EliLink está construindo, o que vem depois e o que já funciona. Cada item é uma issue aberta no GitHub.",
    markdown: undefined,
  },
  "/signup": {
    title: "Criar conta — EliLink",
    description:
      "Crie uma conta grátis no EliLink: links curtos com estatísticas de cliques, QR codes e rastreamento UTM para a sua equipe. Sem cartão.",
    markdown: undefined,
  },
  "/report": {
    title: "Denunciar um link curto — EliLink",
    description:
      "Denuncie um link curto do EliLink usado para phishing, malware ou spam. Revisamos toda denúncia. Seu e-mail é opcional.",
    markdown: undefined,
  },
  "/login": {
    title: "Entrar — EliLink",
    description:
      "Entre na sua conta EliLink para cuidar dos links curtos, QR codes e estatísticas.",
    markdown: undefined,
  },
  "/privacy": {
    title: "Política de privacidade — o EliLink nunca guarda seu endereço IP",
    description:
      "O que o EliLink guarda e o que não guarda: país, origem, aparelho e horário dos cliques, nunca um endereço IP.",
    markdown: `# Política de privacidade

Esta política explica o que o EliLink coleta, por quê, a base legal disso e como você pode exercer seus direitos. Última atualização em 6 de novembro de 2026.

## Controlador dos dados

Andrea Bruno (Viale Gabriele D'Annunzio 23, 34138 Trieste (TS), Itália; P.IVA 01457780326) é o controlador dos dados do EliLink. Para um pedido ou dúvida sobre privacidade, escreva para [suporte@primire.com.br](mailto:suporte@primire.com.br).

## Dados que coletamos

Coletamos o endereço de e-mail e o nome da sua conta, além das organizações, links, domínios e configurações que você cria. Se você entrar com o Google, o Google nos diz seu endereço de e-mail e seu nome. Guardamos uma foto de perfil ou logo de QR que você enviar, e quais assistentes de IA ou chaves de API você conectou e quando foram usados pela última vez. Um arquivo que você importa de outro encurtador de links é lido no seu navegador; só os links dele chegam até nós. As estatísticas de cliques ficam só com um país aproximado, o host de origem, o tipo de aparelho e o horário. Não guardamos endereço IP, localização precisa nem dados que permitam rastreamento entre sites. Se você denunciar um link, guardamos o endereço denunciado, seu motivo e sua observação, e o e-mail que você escolher informar.

Se você aceitar as estatísticas, o PostHog registra eventos do produto ligados à sua conta. Ele não captura automaticamente o que você digita nem reproduz sua tela. Até você responder ao banner, alguns passos na página atual ficam na memória do navegador: aceitar envia, recusar descarta. O Sentry recebe relatórios técnicos de erro com o erro, o navegador e o caminho da página, depois que as query strings são removidas. Se você escolher receber novidades ou ofertas por e-mail, registramos em quais listas você entrou, quando e onde você disse isso.

Em links.primire.com.br, um contador de visualizações que nós mesmos operamos (Plausible) conta as visitas: a página, o site de onde você veio, seu navegador, o tipo de aparelho e o país. Ele não grava cookie nem guarda endereço IP. O rodapé da nossa página inicial mostra selos do Fazier, PeerPush, Launchstag e Better Launch que seu navegador carrega dos sites deles, o que diz a eles seu endereço IP e seu navegador.

## Por que tratamos esses dados

Tratamos os dados da conta e da organização para prestar o serviço, enviar e-mails transacionais e fornecer as estatísticas de cliques. O cookie de sessão é necessário para você entrar. Contamos as visitas às páginas com nosso próprio contador sem cookies para saber quais páginas as pessoas leem. O PostHog só roda com o seu consentimento, que você pode retirar a qualquer momento nas configurações de cookies. Perguntamos de novo depois de seis meses. Tratamos os relatórios técnicos de erro para manter o serviço seguro e confiável. Conferimos para onde os links apontam na lista de sites inseguros do Google, para manter phishing e malware fora do serviço. Quando você cria uma conta, redefine uma senha, encurta um link na página inicial, monta um link UTM ou denuncia um link, o Cloudflare Turnstile lê sinais do seu navegador e da sua conexão para conferir se uma pessoa, e não um script, enviou o formulário, para manter cadastros automatizados e abusos fora do serviço. Enviamos novidades e ofertas só para quem pediu; todo e-mail desses tem um link que cancela a inscrição na hora, e as Configurações ligam ou desligam cada lista.

## Cookies

O EliLink grava um cookie de sessão necessário. Se você aceitar as estatísticas, o PostHog também grava um cookie. O armazenamento local guarda sua resposta ao banner, seu tema, a organização que você abriu por último, os dados da sua conta para recarregar rápido (apagados ao sair), seu progresso de configuração e se a página inicial já mostrou um desconto para você; nada disso é enviado para lugar nenhum. Não usamos cookies de publicidade.

## Suboperadores

Usamos a Cloudflare para hospedagem, armazenamento e a verificação Turnstile nos formulários, a Resend para os e-mails da conta (e novidades ou ofertas, se você pediu), a Polar para cobrança, o PostHog EU para estatísticas do produto, o Sentry para monitoramento de erros e o Google para entrar com o Google e para as verificações de links do Web Risk. O Google recebe o endereço de destino de um link quando o link é criado ou editado, quando o conferimos de novo a cada semana e quando o tráfego dele dispara, e o confere na lista de sites inseguros do Google. Ele não recebe nada sobre você nem sobre quem clica no link.

## Retenção e direitos

Guardamos os dados da conta e da organização enquanto sua conta estiver ativa, e as estatísticas de cliques por 400 dias. Você pode acessar, corrigir, exportar ou apagar seus dados, se opor ao tratamento ou restringi-lo, retirar o consentimento ou apagar sua conta nas Configurações. Se você estiver na UE, pode reclamar à autoridade italiana de proteção de dados.

Para ajuda, escreva para [suporte@primire.com.br](mailto:suporte@primire.com.br).`,
  },
  "/terms": {
    title: "Termos de uso — encurtador de links e QR codes EliLink",
    description:
      "As regras para usar o EliLink: uso aceitável, responsabilidades da conta e da organização e cobrança pela Polar.",
    markdown: `# Termos de uso

Estes termos regem seu uso do EliLink. Ao criar uma conta ou usar o serviço, você concorda com eles. Última atualização em 6 de novembro de 2026.

## Aceitação e uso aceitável

Use o EliLink só se concordar com estes termos. Não crie links ilegais, maliciosos, usados para phishing, distribuição de malware, spam ou outro abuso, nem que imitem outra marca para coletar pagamentos ou credenciais. Podemos pausar ou desativar um link ou conta que quebre esta regra, bloquear um host de destino e suspender as organizações de uma conta banida, apagando-as 90 dias depois, a menos que o banimento seja retirado. Uma pausa não é um veredito: dizemos ao dono o porquê e restauramos os links se estivermos errados.

## Denúncias de abuso e recursos

Denuncie um link pelo [formulário de denúncia](/report). Uma denúncia sozinha nunca suspende um link. No plano grátis, ela mostra primeiro um aviso a quem visita, e o link continua funcionando. Para recorrer de uma pausa ou suspensão, escreva para [suporte@primire.com.br](mailto:suporte@primire.com.br) com o nome da sua organização e para que o link serve.

## Contas e organizações

Você precisa manter sua conta segura e é responsável pela atividade nas organizações das quais é dono ou administrador. Os donos das organizações são responsáveis pelos membros delas.

## Planos e cobrança

A Polar é a comerciante registrada do EliLink para os planos pagos. As assinaturas renovam até você cancelar, e você pode gerenciá-las em Assinatura. O EliLink tem licença MIT e pode ser hospedado por conta própria a partir do [repositório público](https://github.com/baronunread/rdyrct). Os termos do serviço hospedado não valem para uma instalação própria.

Os links continuam redirecionando, recebam quantos cliques receberem. Cada plano registra um número definido de cliques por mês para cada organização (5.000 no Grátis, 50.000 no Hobby, 500.000 no Pro). Passado isso, o restante dos cliques daquele mês não é registrado nas estatísticas; os links em si continuam funcionando.

Todo plano inclui uma organização; limites maiores são combinados à parte. Mudar para um plano menor não apaga nada: o que não couber mais vira somente leitura, e os domínios próprios acima do limite continuam funcionando por 30 dias. Códigos de desconto valem na finalização da compra, nas condições mostradas com o código. A Polar cuida dos reembolsos e do seu direito de arrependimento pelas condições dela para compradores.

## Serviço, encerramento e lei

O EliLink é fornecido como está e conforme a disponibilidade, sem garantias. Você pode parar de usar e apagar sua conta a qualquer momento. Podemos suspender ou encerrar contas que quebrem estes termos. A lei italiana rege estes termos, sem limitar os direitos obrigatórios do consumidor no seu país.

## Mudanças e contato

Podemos atualizar estes termos. Continuar usando o EliLink depois que uma mudança entrar em vigor aceita os termos revisados. Escreva para [suporte@primire.com.br](mailto:suporte@primire.com.br) com suas dúvidas.`,
  },
} satisfies Record<string, PageMeta>;
