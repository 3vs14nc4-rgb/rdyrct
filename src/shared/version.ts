/** Fonte única da versão do EliLink. Cada atualização sobe o patch: 1.0.0 → 1.0.1 → 1.0.2. */
export const APP_NAME = "EliLink";
export const APP_VERSION = "1.0.4";

export const CHANGELOG: { version: string; date: string; notes: string[] }[] = [
  {
    version: "1.0.4",
    date: "2026-12-17",
    notes: [
      "Auditoria da integração: erro de acesso do MCP em português, com o id da chamada",
      "Documentação da API e do MCP dentro do painel, sem link quebrado",
      "Aba Cloudflare com estados em português e tráfego completo",
      "Versão numa fonte única: painel, MCP e Cloudflare sempre iguais",
    ],
  },
  {
    version: "1.0.3",
    date: "2026-12-17",
    notes: [
      "Integração Cloudflare no admin: zona, DNS, Worker, D1, KV, filas e tráfego",
      "Servidor MCP completo: links, QR, estatísticas, categorias e domínios",
      "Chave de API pro MCP com configuração pronta pra copiar",
      "Skeleton inteligente fechado: QR, brilho próprio e sem pulo de tela",
    ],
  },
  {
    version: "1.0.2",
    date: "2026-12-17",
    notes: [
      "Título, rótulo e botão em 1 linha só, com … quando não cabe",
      "Ícone em todo botão de ação, do mesmo conjunto",
      "Formatação PT-BR única: número, data, hora, moeda e percentual",
      "Design system: tokens e componentes únicos em todas as telas",
    ],
  },
  {
    version: "1.0.1",
    date: "2026-12-17",
    notes: [
      "Cores novas do painel: sálvia e verde-floresta, terracota mais forte",
      "Contraste conferido no claro e no escuro",
      "Gráficos novos em Apache ECharts: linha, mapa e rosca",
      "Português em todas as telas, e-mails e mensagens",
      "Ícones em todas as abas e menus, celular estilo app",
      "Data e hora completas no cabeçalho",
      "Mesma largura em todas as telas",
      "Quadro de links por status, paginação nas listas",
      "Dependências não usadas removidas",
      "Link com senha, validade e limite de cliques",
      "Aviso de destino quebrado e saúde do link",
      "Modelos WhatsApp, Instagram, orçamento e agendamento",
      "Prévia social para WhatsApp e Instagram",
      "Criar links e imprimir QR em lote",
      "Página link-na-bio",
      "Destino por aparelho e país, teste A/B",
      "Pixel da Meta, Tag do Google e webhook",
      "Histórico, logs, cidades e metadados",
      "Categorias com cor e ícone em links/QR, domínios, modelos, página, equipe, pixel e webhook",
      "Multi-domínios com padrão e status; multilinks agrupados por destino",
      "Dependências atualizadas e limpas",
      "Plano e newsletter só aparecem quando configurados",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-12-17",
    notes: [
      "Lançamento do EliLink em links.primire.com.br",
      "Interface em português, marca Primire, mobile estilo app",
      "Convite por link copiável, logo no QR sem R2",
      "Paginação, setas de comparação, helptips e ícones nos títulos",
    ],
  },
];
