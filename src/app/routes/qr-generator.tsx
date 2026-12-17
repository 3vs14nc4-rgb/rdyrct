/** The page makes no request of its own: the logo stays in the browser as a data URL.
 * The upsell is a plain offer, not a button that posts somewhere. */
import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { Link } from "@tanstack/react-router";
import * as v from "valibot";
import { ArrowRight } from "@/app/ui/icons";
import { buttonClass } from "../ui/button-class";
import { Field, Input } from "../ui/field";
import { trackCta } from "../lib/track-cta";
import { QRPreview, QrDownloadButtons, qrDataUrl } from "../components/qr";
import { QrContrastNote, QrEditorRows } from "../components/qr-pickers";
import { applyQrPatch, qrLookOf, qrPreviewProps, resolveLook, type QrValues } from "../lib/qr-look";
import { useSeo } from "../lib/seo";
import { useMarketingScroll } from "../lib/marketing-scroll";
import { FaqList } from "../components/faq-list";
import { useAudience } from "../lib/audience";
import { LandingHeader } from "../components/landing-header";
import { MarketingLink } from "../components/marketing-link";
import { Footer } from "../ui/footer";
import { WebMcpMarketingTools } from "../components/webmcp-marketing-tools";
import { registerWebMcpTools, type WebMcpTool } from "../lib/webmcp";
import { PageHero } from "../components/marketing-kit";

const QR_STEPS = [
  ["Informe um link ou texto", "Cole a URL ou o texto que você quer que um celular abra."],
  [
    "Escolha o visual",
    "Escolha estilos de pontos e cores e adicione um logotipo opcional do seu dispositivo.",
  ],
  [
    "Baixe o código",
    "Salve como PNG para telas e documentos, ou SVG quando precisar ampliar para impressão.",
  ],
] as const;
import { QR_CORNER_STYLES, QR_DOT_STYLES, type JsonValue } from "@/shared/types";

const hexColor = v.pipe(v.string(), v.regex(/^#[0-9a-fA-F]{6}$/));
const backgroundColor = v.union([
  v.literal("transparent"),
  v.pipe(v.string(), v.regex(/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/)),
]);
const generateQrInput = v.object({
  value: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(2_000)),
  dotStyle: v.optional(v.picklist(QR_DOT_STYLES)),
  cornerStyle: v.optional(v.picklist(QR_CORNER_STYLES)),
  dotColor: v.optional(hexColor),
  eyeColor: v.optional(hexColor),
  background: v.optional(backgroundColor),
  logoSize: v.optional(v.picklist([0.25, 0.35, 0.5, 0.65])),
});
const downloadQrInput = v.object({
  format: v.optional(v.picklist(["png", "svg"])),
});
type QrToolInput = v.InferOutput<typeof generateQrInput>;
type QrState = { encoded: string; values: QrValues };

const qrAppearanceFields = [
  ["dotStyle", "qrStyle"],
  ["cornerStyle", "qrCorner"],
  ["dotColor", "qrColor"],
  ["eyeColor", "qrEyeColor"],
  ["background", "qrBg"],
  ["logoSize", "qrLogoSize"],
] as const;

function qrAppearance(input: QrToolInput): Partial<QrValues> {
  // SAFETY: each tuple pairs a WebMCP input key with a QrValues key, and logoSize is the only numeric input.
  return Object.fromEntries(
    qrAppearanceFields.flatMap(([source, target]) => {
      const value = input[source];
      return value === undefined ? [] : [[target, String(value)]];
    }),
  ) as Partial<QrValues>;
}

function qrDownloadFormat(input: JsonValue): "png" | "svg" | null {
  const parsed = v.safeParse(downloadQrInput, input);
  return parsed.success ? (parsed.output.format ?? "png") : null;
}

function enabledQrDownloadButton(extension: "png" | "svg"): HTMLButtonElement | null {
  const button = document.querySelector<HTMLButtonElement>(
    `[aria-label="Baixar código QR como ${extension.toUpperCase()}"]`,
  );
  return button?.disabled ? null : button;
}

function startQrDownload(input: JsonValue, { encoded }: QrState): string {
  const extension = qrDownloadFormat(input);
  if (!extension) return "Escolha PNG ou SVG para baixar o QR.";
  if (!encoded) return "Gere um código QR primeiro e depois baixe.";
  const button = enabledQrDownloadButton(extension);
  if (!button) return "O código QR visível ainda não está pronto para baixar.";
  button.click();
  return `Download de qr.${extension} iniciado neste navegador.`;
}

const EMPTY_QR: QrValues = {
  qrStyle: "",
  qrColor: "",
  qrLogo: "",
  qrCorner: "",
  qrBg: "",
  qrEyeColor: "",
  qrLogoSize: "",
};

export const QR_TYPES = [
  { to: "/qr-code-generator", label: "Código QR para um link ou texto" },
  { to: "/wifi-qr-code", label: "Código QR de Wi-Fi" },
  { to: "/vcard-qr-code", label: "Código QR vCard para cartões de visita" },
  { to: "/whatsapp-qr-code", label: "Código QR de WhatsApp" },
] as const;

export type QrTypePath = (typeof QR_TYPES)[number]["to"];

function CodeStage({
  encoded,
  values,
  name,
  label,
}: {
  encoded: string;
  values: QrValues;
  name: string;
  label?: string;
}) {
  const props = qrPreviewProps(values);
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-[14px] bg-bg bg-[radial-gradient(120%_80%_at_50%_0%,color-mix(in_oklab,var(--accent)_12%,transparent),transparent_70%)] px-5 py-8 lg:col-start-2 lg:row-span-2 lg:row-start-1">
      {encoded ? (
        <QRPreview
          url={encoded}
          label={label}
          {...props}
          sizeClass="size-56 rounded-2xl border-0 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_18px_40px_-14px_rgb(0_0_0/0.28)] sm:size-64"
        />
      ) : (
        <div className="grid size-56 place-items-center rounded-2xl text-center text-xs text-muted shadow-[inset_0_0_0_1.5px_var(--border)] sm:size-64">
          Seu código aparece aqui
        </div>
      )}
      <QrDownloadButtons
        url={encoded}
        name={name}
        look={resolveLook(props)}
        disabled={!encoded}
        prominent
      />
      <QrContrastNote look={qrLookOf(values)} />
    </div>
  );
}

export function QrCard({
  encoded,
  values,
  setValues,
  name = "qr",
  current,
  label,
  children,
}: {
  encoded: string;
  values: QrValues;
  setValues: Dispatch<SetStateAction<QrValues>>;
  name?: string;
  current: QrTypePath;
  label?: string;
  children: ReactNode;
}) {
  const [logoName, setLogoName] = useState<string>();
  return (
    <div className="flex w-full flex-col gap-4 max-sm:-mx-4 max-sm:w-[calc(100%+2rem)]">
      <div className="grid w-full gap-1.5 rounded-[20px] bg-surface p-1.5 text-left smooth-shadow-ring-lg lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_1fr]">
        <div className="flex min-w-0 flex-col gap-3 px-3 pt-3 sm:px-4 sm:pt-4">{children}</div>
        <CodeStage encoded={encoded} values={values} name={name} label={label} />
        <div className="min-w-0 px-3 pb-1 sm:px-4">
          <QrEditorRows
            look={qrLookOf(values)}
            localLogo
            logoName={logoName ?? "Seu logotipo"}
            onChange={(patch, fileName) => {
              if (fileName) setLogoName(fileName);
              if (patch.qrLogo === "") setLogoName(undefined);
              setValues((v) => applyQrPatch(v, patch));
            }}
          />
        </div>
      </div>
      <nav aria-label="Outros códigos QR" className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span className="text-muted">Também grátis:</span>
        {QR_TYPES.filter((type) => type.to !== current).map((type) => (
          <MarketingLink
            key={type.to}
            to={type.to}
            className="text-accent underline decoration-accent/40 underline-offset-2 [@media(hover:hover)]:hover:decoration-accent"
          >
            {type.label}
          </MarketingLink>
        ))}
      </nav>
    </div>
  );
}

/** Off the network: the page claims nothing you type leaves the browser, so no POST here. */
function TrackingSection() {
  return (
    <section className="flex w-full flex-col gap-3 rounded-2xl border border-dashed border-border p-6 sm:p-8">
      <h2 className="text-lg font-bold">Quer saber se alguém escaneia?</h2>
      <p className="text-sm text-muted">
        Um código estático guarda o destino nos pontos, então nada é reportado de volta. Aponte-o
        para um link curto e o EliLink conta cada escaneamento por país, dispositivo e hora, sem
        guardar endereço IP. Comece grátis e faça upgrade quando quiser.{" "}
        <a href="/blog/qr-code-tracking" className="text-accent underline underline-offset-4">
          Como funciona o rastreamento de código QR
        </a>
        .
      </p>
      <div className="flex flex-wrap items-center gap-4 pt-1">
        <Link
          to="/signup"
          onClick={() => trackCta("qr_page_signup")}
          className={buttonClass({ variant: "primary" })}
        >
          Comece grátis <ArrowRight size={14} />
        </Link>
        <MarketingLink
          to="/pricing"
          onClick={() => trackCta("qr_page_pricing")}
          className="text-sm text-accent hover:underline"
        >
          Veja Hobby e Pro
        </MarketingLink>
      </div>
    </section>
  );
}

function OpenSourceNote() {
  return (
    <div className="flex w-full flex-col gap-3 border-t border-border pt-8 text-sm text-muted">
      <h2 className="text-sm font-bold text-text">Grátis, e feito com código aberto</h2>
      <p>
        Os códigos aqui são desenhados pelo{" "}
        <a
          href="https://github.com/kozakdenys/qr-code-styling"
          target="_blank"
          rel="noreferrer noopener"
          className="text-accent hover:underline"
        >
          qr-code-styling
        </a>
        , os logotipos são limpos com o{" "}
        <a
          href="https://github.com/svg/svgo"
          target="_blank"
          rel="noreferrer noopener"
          className="text-accent hover:underline"
        >
          SVGO
        </a>{" "}
        e o{" "}
        <a
          href="https://github.com/Donaldcwl/browser-image-compression"
          target="_blank"
          rel="noreferrer noopener"
          className="text-accent hover:underline"
        >
          browser-image-compression
        </a>
        , e a própria página é React e Tailwind. Tudo é de código aberto e roda na sua máquina.
      </p>
      <p>
        Achamos que ferramentas como esta deveriam ser grátis e de código aberto. Um código QR é um
        quadrado de pontos: ninguém deveria pagar uma assinatura para desenhar um, nem precisar
        entregar um e-mail por um PNG.
      </p>
      <p>
        O EliLink, as estatísticas de links e QR em equipe por trás desta página, é como o trabalho
        se paga. Ele existe para este gerador continuar grátis e para as empresas que o usam verem
        qual cartaz, panfleto ou vitrine realmente trouxe pessoas. Se isso for útil para você,{" "}
        <Link to="/signup" className="text-accent hover:underline">
          ele também começa grátis
        </Link>
        .
      </p>
    </div>
  );
}

const qrFaqs = [
  {
    q: "Este gerador de código QR é grátis mesmo?",
    a: "Sim. Sem conta, sem marca d’água na imagem, sem expiração e sem limite de quantos códigos você cria. O código é desenhado no seu navegador, então não nos custa nada oferecê-lo.",
  },
  {
    q: "Posso colocar meu logotipo no meio de um código QR?",
    a: "Sim. Solte um PNG, JPG ou SVG e escolha quanto do código ele cobre. A imagem é preparada no seu navegador e nunca é enviada. Mantenha o logotipo pequeno e quadrado se o código precisar ser escaneado de longe.",
  },
  {
    q: "PNG ou SVG?",
    a: "SVG para qualquer coisa impressa: o padrão QR continua nítido em qualquer tamanho, enquanto um logotipo raster pode borrar ao ser ampliado além da resolução dele. PNG para telas, e-mail e slides.",
  },
  {
    q: "O que é um código QR dinâmico, e eu preciso de um?",
    a: "Um código QR dinâmico aponta para um link curto que você controla, então dá para mudar o destino depois de impresso e contar os escaneamentos. Um código estático guarda o destino nos pontos: funciona para sempre, mas não pode ser redirecionado nem medido. Para ter um, aponte o código para um link curto seu.",
  },
  {
    q: "Códigos QR expiram?",
    a: "A imagem nunca expira. O que pode expirar é aquilo para onde ela aponta, que é o argumento para apontá-la para um link curto seu, e não para uma URL que outra pessoa controla.",
  },
  {
    q: "Há um limite de quantas vezes um código QR pode ser escaneado?",
    a: "Este é um código QR estático, então o próprio código não tem limite de escaneamentos. Ele não reporta escaneamentos. O site ou serviço para onde ele aponta pode ter os próprios limites.",
  },
  {
    q: "Posso usar o código QR impresso?",
    a: "Sim. Baixe SVG quando precisar ampliar o código para impressão. PNG é uma imagem de tamanho fixo que funciona bem para telas, documentos e impressões menores. Escaneie uma prova no tamanho final antes de imprimir um lote grande.",
  },
  {
    q: "O gerador de código QR envia meu link ou logotipo?",
    a: "Não. O código é criado no seu navegador, e o logotipo também é preparado ali. O EliLink não recebe nem guarda o valor que você informa nem o logotipo que escolhe.",
  },
];

export function QrFaq({
  faqs = qrFaqs,
  title = "Perguntas sobre código QR",
}: {
  faqs?: { q: string; a: string }[];
  title?: string;
}) {
  return (
    <div className="flex w-full">
      <FaqList faqs={faqs} title={title} />
    </div>
  );
}

export function QrGeneratorPage() {
  // The header has to know: hardcoding "signed out" showed Log in and Sign up to somebody with a session.
  const { authed } = useAudience();
  useSeo("/qr-code-generator");
  useMarketingScroll();
  const [value, setValue] = useState("");
  const [values, setValues] = useState<QrValues>(EMPTY_QR);
  const qrState = useRef({ encoded: "", values: EMPTY_QR });

  useEffect(() => {
    qrState.current = { encoded: value.trim(), values };
  }, [value, values]);

  useEffect(() => {
    const tools: WebMcpTool[] = [
      {
        name: "generate_qr_code",
        description:
          "Defina o valor e a aparência opcional de um código QR no gerador visível. A pessoa pode então baixá-lo ou lê-lo como imagem com get_qr_code.",
        inputSchema: {
          type: "object",
          properties: {
            value: { type: "string", minLength: 1, maxLength: 2_000 },
            dotStyle: { type: "string", enum: [...QR_DOT_STYLES] },
            cornerStyle: { type: "string", enum: [...QR_CORNER_STYLES] },
            dotColor: { type: "string", pattern: "^#[0-9a-fA-F]{6}$" },
            eyeColor: { type: "string", pattern: "^#[0-9a-fA-F]{6}$" },
            background: {
              anyOf: [
                { type: "string", const: "transparent" },
                { type: "string", pattern: "^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$" },
              ],
            },
            logoSize: { type: "number", enum: [0.25, 0.35, 0.5, 0.65] },
          },
          required: ["value"],
        },
        annotations: { readOnlyHint: false },
        execute: async (input) => {
          const parsed = v.safeParse(generateQrInput, input);
          if (!parsed.success)
            return "Esse valor de QR não é válido. Informe um texto não vazio e tente de novo.";
          const next = { ...qrState.current.values, ...qrAppearance(parsed.output) };
          qrState.current = { encoded: parsed.output.value, values: next };
          setValue(parsed.output.value);
          setValues(next);
          return "O gerador de QR agora mostra esse valor e essa aparência. Você pode baixá-lo ou lê-lo com get_qr_code.";
        },
      },
      {
        name: "get_qr_code",
        description:
          "Retorne o código QR atualmente visível no gerador como uma URL de dados de imagem (PNG ou SVG), para poder ser mostrado ou anexado diretamente. Use isto em vez de download_qr_code quando o resultado precisar ser a própria imagem, e não um arquivo. Use depois de gerar um código QR.",
        inputSchema: {
          type: "object",
          properties: { format: { type: "string", enum: ["png", "svg"] } },
        },
        annotations: { readOnlyHint: true, untrustedContentHint: true },
        execute: async (input) => {
          const parsed = v.safeParse(downloadQrInput, input);
          const extension = (parsed.success ? parsed.output.format : undefined) ?? "png";
          if (!qrState.current.encoded) return "Gere um código QR primeiro e depois leia.";
          const look = resolveLook(qrPreviewProps(qrState.current.values));
          return qrDataUrl(qrState.current.encoded, look, extension);
        },
      },
      {
        name: "download_qr_code",
        description:
          "Baixe o código QR atualmente visível no gerador como arquivo PNG ou SVG. Use depois de gerar um código QR. Um agente que precise da própria imagem deve usar get_qr_code.",
        inputSchema: {
          type: "object",
          properties: { format: { type: "string", enum: ["png", "svg"] } },
        },
        annotations: { readOnlyHint: false },
        execute: async (input) => startQrDownload(input, qrState.current),
      },
    ];
    return registerWebMcpTools(tools);
  }, []);

  const encoded = value.trim();

  return (
    <div className="page-column">
      <WebMcpMarketingTools />
      <LandingHeader authed={authed} />

      <PageHero
        title="Gerador de código QR com logotipo"
        intro="Adicione seu logotipo e suas cores e baixe um PNG ou um SVG. Sem conta, sem marca d’água, sem expiração, e nada do que você digita sai do seu navegador."
      >
        <QrCard
          encoded={encoded}
          values={values}
          setValues={setValues}
          current="/qr-code-generator"
        >
          <Field label="Link ou texto">
            <Input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="https://exemplo.com.br/oferta-de-primavera"
              autoComplete="off"
            />
          </Field>
        </QrCard>
      </PageHero>
      <main className="flex flex-col items-center gap-12 py-12">
        <section className="w-full">
          <h2 className="mb-6 text-2xl font-bold tracking-tight sm:text-3xl">
            Como criar um código QR <span className="text-muted">em três passos, sem conta.</span>
          </h2>
          <ol className="grid gap-6 border-t border-border sm:grid-cols-3">
            {QR_STEPS.map(([title, body], index) => (
              <li key={title} className="pt-5 pr-6">
                <span className="tnum text-sm font-bold text-accent">{index + 1}</span>
                <p className="mt-1 font-bold">{title}</p>
                <p className="mt-1 text-sm text-muted">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="flex w-full flex-col gap-3 text-sm">
          <h2 className="text-xl font-bold text-balance">Escolha PNG ou SVG para seu código QR</h2>
          <p className="text-muted">
            PNG é uma imagem de tamanho fixo para sites, e-mail, documentos e slides. SVG é um
            arquivo vetorial que mantém o padrão QR nítido quando uma gráfica o amplia para um
            cartaz ou embalagem. Logotipos raster ainda podem borrar ao serem ampliados além da
            resolução efetiva deles. Para impressão, escaneie uma prova no tamanho pretendido antes
            de fazer uma tiragem grande.
          </p>
          <h2 className="pt-3 text-xl font-bold text-balance">
            Códigos QR estáticos e rastreamento de escaneamentos
          </h2>
          <p className="text-muted">
            Este gerador cria códigos QR estáticos: o link ou texto fica guardado no próprio padrão.
            O código não expira e não tem limite de escaneamentos, mas mudar o destino dele
            significa criar um novo código. Para medir escaneamentos ou mudar o destino depois,
            aponte o código para um link curto que você gerencia. O link curto pode contar as
            visitas enquanto o código QR continua o mesmo.
          </p>
          <p className="text-muted">
            O código QR e o logotipo opcional são processados no seu navegador. O EliLink não recebe
            nem guarda o valor que você informa nem o logotipo que escolhe.
          </p>
        </section>

        <TrackingSection />

        <QrFaq />

        <section className="flex w-full flex-col gap-3 text-sm">
          <h2 className="text-xl font-bold text-balance">Prepare seu código QR para impressão</h2>
          <p className="text-muted">
            Confira o logotipo, o tamanho impresso e a prova final antes de encomendar cartões,
            cardápios ou cartazes.
          </p>
          <ul className="flex list-disc flex-col gap-2 pl-5">
            <li>
              <a href="/blog/qr-code-logo" className="text-accent underline underline-offset-4">
                Como adicionar um logotipo a um código QR
              </a>
            </li>
            <li>
              <a href="/blog/qr-code-size" className="text-accent underline underline-offset-4">
                Escolha um tamanho de código QR para impressão
              </a>
            </li>
            <li>
              <a href="/blog/qr-code-testing" className="text-accent underline underline-offset-4">
                Teste um código QR antes de publicar
              </a>
            </li>
          </ul>
        </section>

        <OpenSourceNote />
      </main>

      <Footer />
    </div>
  );
}
