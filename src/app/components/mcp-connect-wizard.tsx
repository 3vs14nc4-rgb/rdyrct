/**
 * A token needs the person to finish the browser consent screen, so the grant
 * showing up in the Connected list is the proof; the waiting state polls for it (#139).
 */
import type { ReactNode } from "react";
import { cn } from "../ui/cn";
import { Button } from "../ui/button";
import { buttonClass } from "../ui/button-class";
import { CopyButton } from "../ui/copy-button";
import { useToast } from "../ui/toast";
import { ChartColumn, Link2, Pencil, Search } from "../ui/icons";
import { LiveStatus } from "../ui/live-status";
import { copyToClipboard } from "../lib/clipboard";
import { useMcpUrl } from "../lib/mcp-url";
import {
  claudeCodeCommand,
  cursorConfig,
  cursorInstallLink,
  vscodeConfig,
  vscodeInstallLink,
} from "../lib/mcp-install";
import { McpAgentPromptButton } from "./mcp-setup-prompt";
import { AssistantMark, type AssistantMarkId } from "./assistant-mark";

export type AssistantId = AssistantMarkId;

interface Assistant {
  id: AssistantId;
  label: string;
}

const ASSISTANTS: readonly Assistant[] = [
  { id: "claude", label: "Claude" },
  { id: "chatgpt", label: "ChatGPT" },
  { id: "cursor", label: "Cursor" },
  { id: "vscode", label: "VS Code" },
  { id: "claude-code", label: "Claude Code" },
  { id: "other", label: "Outro" },
];

export const DEFAULT_ASSISTANT: AssistantId = "claude";

export function isAssistantId(value: string | null): value is AssistantId {
  return ASSISTANTS.some((a) => a.id === value);
}

function AssistantTile({
  assistant,
  selected,
  onSelect,
}: {
  assistant: Assistant;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "flex cursor-pointer flex-col items-center gap-2 rounded-xl px-1 py-3 text-xs outline-none transition-[background-color,box-shadow,color] duration-150 focus-visible:shadow-[0_0_0_2px_var(--accent)]",
        selected
          ? "bg-surface-2 font-semibold text-text shadow-[0_0_0_2px_var(--accent)]"
          : "text-muted [@media(hover:hover)]:hover:bg-surface-2 [@media(hover:hover)]:hover:text-text",
      )}
    >
      <span
        aria-hidden
        className="flex size-10 items-center justify-center rounded-[10px] bg-surface text-text smooth-shadow-ring-xs"
      >
        <AssistantMark id={assistant.id} className="size-[22px]" />
      </span>
      <span className="max-w-full truncate">{assistant.label}</span>
    </button>
  );
}

function CopyField({
  value,
  label,
  block,
  wrap,
}: {
  value: string;
  label: string;
  block?: boolean;
  wrap?: boolean;
}) {
  const toast = useToast();
  return (
    <div className="flex items-start gap-1 rounded-lg bg-surface-2 py-1.5 pr-1.5 pl-3">
      {block ? (
        <pre className="min-w-0 flex-1 overflow-x-auto py-1 font-mono text-xs leading-relaxed">
          {value}
        </pre>
      ) : (
        <code
          className={cn(
            "min-w-0 flex-1 py-1.5 font-mono text-xs",
            wrap ? "break-words" : "overflow-x-auto whitespace-nowrap",
          )}
        >
          {value}
        </code>
      )}
      <CopyButton text={value} label={label} onCopy={(text) => copyToClipboard(text, toast)} />
    </div>
  );
}

function Steps({ children }: { children: ReactNode[] }) {
  return (
    <ol className="flex flex-col">
      {children.map((step, i) => (
        <li key={i} className="flex gap-3">
          <div className="flex flex-col items-center">
            <span className="tnum flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold smooth-shadow-ring-xs">
              {i + 1}
            </span>
            {i < children.length - 1 && <span aria-hidden className="my-1 w-px flex-1 bg-border" />}
          </div>
          <div
            className={cn(
              "flex min-w-0 flex-1 flex-col gap-2 pt-0.5 text-sm",
              i < children.length - 1 && "pb-5",
            )}
          >
            {step}
          </div>
        </li>
      ))}
    </ol>
  );
}

function ClaudeSteps() {
  return (
    <Steps>
      <p>No Claude, vá em Settings → Connectors e selecione Add custom connector.</p>
      <p>Cole a URL acima.</p>
      <p>Selecione Add. O Claude abre esta página para você entrar e aprovar.</p>
    </Steps>
  );
}

function ChatgptSteps() {
  return (
    <Steps>
      <p>
        No ChatGPT, vá em Settings → Apps & Connectors → Advanced settings e ligue o Developer mode
        (só Plus, Pro ou Enterprise).
      </p>
      <p>
        Em Connectors, selecione Add custom connector, cole a URL acima e escolha OAuth como método
        de autenticação.
      </p>
      <p>
        Comece um chat novo, selecione + → More → Developer mode e escolha este conector para
        entrar.
      </p>
    </Steps>
  );
}

function CursorSteps({ url }: { url: string }) {
  return (
    <Steps>
      <>
        <p>Adicione o servidor. O Cursor abre e pede sua confirmação.</p>
        <div>
          <a href={cursorInstallLink(url)} className={buttonClass({ variant: "primary" })}>
            Adicionar ao Cursor
          </a>
        </div>
      </>
      <p>Selecione Connect ao lado de EliLink, depois entre e aprove o acesso neste site.</p>
      <>
        <p>Se o botão não fizer nada, adicione isto ao .cursor/mcp.json.</p>
        <CopyField block value={cursorConfig(url)} label="Copiar configuração do Cursor" />
      </>
    </Steps>
  );
}

function VscodeSteps({ url }: { url: string }) {
  return (
    <Steps>
      <>
        <p>Adicione o servidor. O VS Code abre e pede sua confirmação.</p>
        <div>
          <a href={vscodeInstallLink(url)} className={buttonClass({ variant: "primary" })}>
            Adicionar ao VS Code
          </a>
        </div>
      </>
      <p>Selecione Start no servidor quando o VS Code oferecer, depois entre e aprove o acesso.</p>
      <>
        <p>Se o botão não fizer nada, adicione isto ao .vscode/mcp.json.</p>
        <CopyField block value={vscodeConfig(url)} label="Copiar configuração do VS Code" />
      </>
    </Steps>
  );
}

function ClaudeCodeSteps({ url }: { url: string }) {
  return (
    <Steps>
      <>
        <p>Rode isto no seu terminal.</p>
        <CopyField wrap value={claudeCodeCommand(url)} label="Copiar comando" />
      </>
      <p>No Claude Code, rode /mcp e selecione EliLink para entrar.</p>
      <p>Aprove o acesso neste site.</p>
    </Steps>
  );
}

function OtherSteps() {
  return (
    <Steps>
      <p>Encontre onde sua ferramenta gerencia servidores MCP ou conectores.</p>
      <p>Adicione um servidor remoto via HTTP streamable com a URL acima.</p>
      <>
        <p>
          Entre quando a ferramenta pedir. O EliLink aceita OAuth, então não há chave para colar.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <McpAgentPromptButton />
          <span className="text-xs text-muted">Ou peça para seu agente configurar para você.</span>
        </div>
      </>
    </Steps>
  );
}

function StepsFor({ id, url }: { id: AssistantId; url: string }) {
  const steps = {
    claude: <ClaudeSteps />,
    chatgpt: <ChatgptSteps />,
    cursor: <CursorSteps url={url} />,
    vscode: <VscodeSteps url={url} />,
    "claude-code": <ClaudeCodeSteps url={url} />,
    other: <OtherSteps />,
  } satisfies Record<AssistantId, ReactNode>;
  return steps[id];
}

/** Taken from the tools the Worker lists (src/worker/routes/mcp.ts). */
const CAPABILITIES = [
  {
    icon: Link2,
    title: "Criar links",
    hint: "Encurte uma URL, em qualquer um dos seus domínios, com código QR.",
  },
  { icon: Search, title: "Encontrar links", hint: "Busque pelo final, destino ou título." },
  {
    icon: ChartColumn,
    title: "Ler seus cliques",
    hint: "Totais, links principais, países, referências e aparelhos.",
  },
  { icon: Pencil, title: "Mudar para onde um link vai", hint: "Aponte para um destino novo." },
] as const;

function Capabilities() {
  return (
    <div>
      <p className="text-sm font-semibold">O que ele pode fazer</p>
      <ul className="mt-3 flex flex-col gap-3.5">
        {CAPABILITIES.map(({ icon: Icon, title, hint }) => (
          <li key={title} className="flex gap-3">
            <span
              aria-hidden
              className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted"
            >
              <Icon size={16} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium">{title}</p>
              <p className="text-xs text-pretty text-muted">{hint}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function WaitRow({
  waiting,
  onStart,
  onCancel,
}: {
  waiting: boolean;
  onStart: () => void;
  onCancel: () => void;
}) {
  if (!waiting)
    return (
      <div>
        <Button variant="outline" onClick={onStart}>
          Já adicionei o servidor
        </Button>
      </div>
    );
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-surface-2 px-3 py-2.5"
    >
      <div className="min-w-0 flex-1">
        <LiveStatus
          done={false}
          announce={false}
          label="Esperando a conexão"
          className="text-sm font-semibold"
        />
        <p className="text-xs text-pretty text-muted">
          Conclua o login e aprove o acesso na sua ferramenta de IA. Ele aparece sozinho em
          Conectados.
        </p>
      </div>
      <Button variant="ghost" size="sm" onClick={onCancel}>
        Cancelar
      </Button>
    </div>
  );
}

/** `waiting` is owned by the caller: it polls the connected list while waiting
 * and needs to know the instant a new grant shows up, which lives beside that
 * query, not in here. */
export function McpConnectWizard({
  assistant,
  onAssistantChange,
  waiting,
  onStartWaiting,
  onCancelWaiting,
}: {
  assistant: AssistantId;
  onAssistantChange: (id: AssistantId) => void;
  waiting: boolean;
  onStartWaiting: () => void;
  onCancelWaiting: () => void;
}) {
  const url = useMcpUrl();
  const current = ASSISTANTS.find((a) => a.id === assistant) ?? ASSISTANTS[0]!;

  return (
    <section
      aria-label="Conectar um assistente"
      className="grid gap-6 rounded-2xl bg-surface p-4 smooth-shadow-ring-xs sm:p-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-8"
    >
      <div className="flex min-w-0 flex-col gap-5">
        <div
          role="group"
          aria-label="Assistente de IA"
          className="grid grid-cols-3 gap-1.5 sm:grid-cols-6"
        >
          {ASSISTANTS.map((a) => (
            <AssistantTile
              key={a.id}
              assistant={a}
              selected={a.id === current.id}
              onSelect={() => onAssistantChange(a.id)}
            />
          ))}
        </div>

        <div className="flex flex-col gap-1.5">
          <p className="text-xs text-muted">URL do servidor MCP</p>
          <CopyField value={url} label="Copiar URL" />
        </div>

        <StepsFor id={current.id} url={url} />

        <WaitRow waiting={waiting} onStart={onStartWaiting} onCancel={onCancelWaiting} />
      </div>

      <div className="border-t border-border pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
        <Capabilities />
      </div>
    </section>
  );
}
