# Design system do EliLink

Fonte única visual do painel (1.0.2). Tela nenhuma inventa cor, medida,
componente ou formatação: usa token, componente de `src/app/ui/` e
`src/shared/format.ts`. A skill de design do projeto
(`.claude/skills/rdyrct-design`) continua valendo para tipografia, cor e cópia.

## Tokens (`src/app/styles.css`)

- Cor: `--bg`, `--surface`, `--surface-2`, `--border`, `--text`, `--muted`,
  `--accent`, `--accent-2`, `--danger`, `--butter`, `--sky`, `--chart`
  (claro e escuro, contraste AA conferido por `scripts/check-contrast.ts`).
- Espaço: `--space-1` a `--space-8` (base 4px, escala do Tailwind travada).
- Raio: `--radius-sm/md/lg/xl/2xl`. Sombra: `--shadow-sm/md/lg`.
- Fonte: Figtree (leitura) e JetBrains Mono (identificador); tamanhos
  `--text-xs/sm/base/lg/xl/2xl` travados na escala.
- Controle: `--control-h-sm` (32px) e `--control-h-md` (36px);
  ícone `--icon-sm/md`. Largura única: `--page-max` (64rem) em toda tela.

## Componentes únicos (`src/app/ui/`)

`Button`/`IconButton`/`buttonClass` (âncora), `Card`, `Field`/`Input`/`Select`,
`Badge`, `Table`/`Th`/`Td`, `Dialog`/`ConfirmDialog`, `Menu`/`MenuItem`,
`PanelTabs`, `Segmented`, `FilterChips`, `Pagination`, `SettingsGroup/Row`,
`PageHeader`, `Helptip`, `toast`, `Skeleton`, `Spinner`/`BusyContent`.
Estilo duplicado por tela é defeito: sobe pro componente.

## Regras

1. **1 linha só**: título, rótulo, botão, aba, selo e item de menu nunca
   quebram em 2 linhas (computador e celular 390px). Trunca com `…`; o texto
   inteiro fica em `title`/tooltip. Prosa e novidades podem ter várias linhas.
2. **Ícone em toda ação**: conjunto único em `ui/icons.tsx`, escolha pelo
   rótulo em `ui/action-icon.tsx`; o `Button` põe sozinho, `icon={null}` desliga.
3. **Formatação PT-BR única**: `src/shared/format.ts` (`formatInt`,
   `formatCompact`, `formatDate`, `formatDateTime`, `formatTime`,
   `formatMoney` R$, `formatPercent`). Nada de `toLocaleString`/`Intl` em tela.
4. **Só PT-BR** na interface; texto explicativo só em helptip `?`.
5. **Celular estilo app**: rodapé de ícones, hambúrguer, data e hora
   completas no cabeçalho; mesma largura em todas as telas.
6. **Gráficos**: Apache ECharts, com formatação PT-BR nos eixos e dicas.
