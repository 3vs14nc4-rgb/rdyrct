/** The URL is tagged with the code the Worker uses on redirect (src/shared/utm.ts), so the page shows exactly what a short link would send.
 * Nothing leaves the browser until Shorten is pressed. */
import { IconLink, IconList } from "@tabler/icons-react";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { ArrowRight, Copy, Plus, X } from "@/app/ui/icons";
import { EMPTY_UTM, UTM_KEYS } from "@/shared/utm";
import type { UtmFields } from "@/shared/utm";
import { Button, IconButton } from "../ui/button";
import { buttonClass } from "../ui/button-class";
import { CopyButton } from "../ui/copy-button";
import { cn } from "../ui/cn";
import { useSlideTo } from "../ui/tab-underline";
import { Segmented } from "../ui/segmented";
import { OverflowTip } from "../ui/overflow-tip";
import { Field, Input } from "../ui/field";
import { BusyContent } from "../ui/spinner";
import { useToast } from "../ui/toast";
import { copyToClipboard } from "../lib/clipboard";
import { CHALLENGE_LABEL, guardedButton, useTurnstile } from "../lib/turnstile";
import { TurnstileSlot } from "../components/turnstile-slot";
import { MAX_ANON_LINKS, rememberAnonLink, storedAnonLinks } from "../lib/anon-links";
import { shortenAnonymously, type AnonLink } from "../lib/shorten-anon";
import { errorMessage } from "../lib/error-message";
import { trackCta } from "../lib/track-cta";
import { useAudience } from "../lib/audience";
import { HrefLink } from "../lib/router-search";
import { MarketingPage } from "../components/marketing-page";
import { FrameRow, FrameSection, FramedSections, SplitHeading } from "../components/marketing-kit";
import { FaqList } from "../components/faq-list";
import { TaggedText } from "../components/utm-tagged-text";
import { BulkInputs, BulkOutput } from "../components/utm-bulk";
import { bulkNote, useBulkLinks } from "../lib/utm-bulk";
import { PRESETS, splitTagged, taggedUrl, tidy, webAddress } from "../lib/utm-tools";
import {
  removeTemplate,
  sameTags,
  saveTemplate,
  templateKey,
  templateName,
  trimTags,
  useUtmTemplates,
} from "../lib/utm-templates";

type UtmKey = keyof UtmFields;

const FIELD_COPY = {
  utmSource: {
    label: "Origem",
    placeholder: "newsletter",
    tip: "De onde o visitante veio: uma newsletter, um site, uma rede social.",
  },
  utmMedium: {
    label: "Mídia",
    placeholder: "email",
    tip: "O tipo de tráfego: email, social, cpc, banner.",
  },
  utmCampaign: {
    label: "Campanha",
    placeholder: "oferta-primavera",
    tip: "A campanha, lançamento ou promoção à qual o link pertence.",
  },
  utmTerm: {
    label: "Termo",
    optional: true,
    placeholder: "tenis-corrida",
    tip: "A palavra-chave para a qual um anúncio de busca paga foi comprado.",
  },
  utmContent: {
    label: "Conteúdo",
    optional: true,
    placeholder: "botao-cabecalho",
    tip: "Diferencia dois links na mesma campanha, como dois anúncios ou dois botões.",
  },
} satisfies Record<UtmKey, { label: string; optional?: true; placeholder: string; tip: string }>;

const FIELDS = UTM_KEYS.map(([param, key]) => ({ param, key, ...FIELD_COPY[key] }));

const PARAMETERS = [
  ["utm_source", "De onde o visitante veio: google, newsletter, linkedin.", "Origem da sessão"],
  ["utm_medium", "O tipo de canal: email, social, cpc, banner, qr.", "Mídia da sessão"],
  [
    "utm_campaign",
    "A campanha, promoção ou lançamento, para todos os links dela serem reportados juntos.",
    "Campanha da sessão",
  ],
  [
    "utm_term",
    "A palavra-chave paga. A maioria dos links deixa de fora.",
    "Termo manual da sessão",
  ],
  [
    "utm_content",
    "Diferencia links que apontam para a mesma página, como dois botões em um e-mail.",
    "Conteúdo do anúncio manual da sessão",
  ],
  [
    "utm_id",
    "Um ID de campanha, o mesmo que você usa ao enviar dados de campanha para o Google Analytics. Este montador não o adiciona: coloque manualmente se precisar.",
    "ID da campanha da sessão",
  ],
] as const;

const NAMING = [
  "Use minúsculas em tudo. O Google Analytics trata Email e email como dois valores.",
  "Escolha um separador, hífen ou sublinhado, e mantenha. Evite espaços: eles viram %20 ou +.",
  "Um nome de origem por plataforma, como linkedin, e não LinkedIn, linked-in e lnkd.",
  "Um nome de mídia por canal. Reutilize email, social e cpc para os canais se agruparem.",
  "Nomeie uma campanha uma vez, com as mesmas palavras que sua equipe usa: oferta-primavera-2026.",
  "Mantenha uma planilha compartilhada dos nomes em uso e confira antes de inventar um novo.",
] as const;

const MISTAKES = [
  [
    "Marcar links dentro do seu próprio site",
    "O Google Analytics 4 mantém a primeira origem de uma visita durante a sessão, mas um clique marcado dentro do seu site pode levar o crédito pelo que o visitante faz depois, como um cadastro ou uma venda. Marque links que trazem pessoas para o seu site, nunca links entre suas próprias páginas.",
  ],
  [
    "Misturar maiúsculas e minúsculas",
    "Newsletter e newsletter, ou Oferta-Primavera e oferta-primavera, dividem uma campanha em duas linhas. O montador avisa quando um valor tem maiúscula ou espaço.",
  ],
  [
    "Deixar de fora origem, mídia ou campanha",
    "O Google diz para usar sempre os três. Um que faltar aparece como (não definido) nos seus relatórios.",
  ],
  [
    "Colocar dados pessoais em uma tag",
    "Uma tag viaja com o link para toda ferramenta do outro lado. Deixe e-mails e nomes de fora.",
  ],
  [
    "Marcar um link que já está marcado",
    "Cole aqui e o montador lê as tags dele nos campos, para você editá-las em vez de adicionar um segundo conjunto.",
  ],
] as const;

const FAQS = [
  {
    q: "O que é um montador de UTM?",
    a: "Um montador de UTM adiciona parâmetros de rastreamento a um link. Você informa um endereço web e uma origem, mídia e campanha, e ele devolve o mesmo endereço com utm_source, utm_medium e utm_campaign adicionados. Ferramentas de estatísticas leem esses parâmetros para dizer qual campanha enviou cada visitante.",
  },
  {
    q: "Como monto um link UTM para o Google Analytics?",
    a: "Cole o endereço da sua página acima, preencha origem, mídia e campanha e copie o link. O Google Analytics 4 lê as três tags sem nenhuma configuração da sua parte. Use o link onde o visitante vai clicar: em um e-mail, um anúncio ou uma postagem.",
  },
  {
    q: "Quais parâmetros UTM devo usar?",
    a: "Use sempre utm_source, utm_medium e utm_campaign, como o Google recomenda. Adicione utm_content quando uma campanha tiver vários links para diferenciar. utm_term é para palavras-chave de busca paga. utm_id é para associar uma campanha a dados que você envia para o Google Analytics.",
  },
  {
    q: "Parâmetros UTM diferenciam maiúsculas de minúsculas?",
    a: "Sim. O Google afirma que os valores dos parâmetros diferenciam maiúsculas de minúsculas, então utm_source=Google e utm_source=google aparecem como duas origens. Use minúsculas em todos os valores.",
  },
  {
    q: "Onde vejo os dados UTM no Google Analytics 4?",
    a: "No relatório Aquisição de tráfego, em Relatórios, depois Aquisição. Ele lista origem, mídia e campanha da sessão, que vêm dos seus utm_source, utm_medium e utm_campaign.",
  },
  {
    q: "Devo colocar tags UTM em links dentro do meu próprio site?",
    a: "Não. O Google Analytics 4 mantém a primeira origem da visita durante a sessão, mas o clique marcado pode dar ao seu próprio site o crédito pelo que acontece depois, como uma venda. Use tags UTM só em links que trazem pessoas para o seu site de outro lugar.",
  },
  {
    q: "Posso montar links UTM em lote?",
    a: "Sim. Escolha Vários links, cole um endereço por linha e escolha os canais. O montador cria um link marcado para cada endereço e canal, até 500 de uma vez. Copie todos, ou baixe um CSV com cada tag na sua própria coluna.",
  },
  {
    q: "Isso é o mesmo que o Campaign URL Builder do Google?",
    a: "Ele adiciona as mesmas tags utm_source, utm_medium, utm_campaign, utm_term e utm_content, então o Google Analytics lê os links do mesmo jeito. Ele também monta vários links de uma vez, salva modelos, avisa sobre maiúsculas e espaços e pode encurtar o link. Ele deixa de fora o utm_id, que você pode adicionar manualmente.",
  },
  {
    q: "Este montador de UTM guarda meus links?",
    a: "Não. O link é montado no seu navegador e nada é enviado, a menos que você aperte Encurtar. Modelos que você salvar ficam neste navegador. Um link curto criado aqui funciona por 24 horas, depois outra pessoa pode ficar com o endereço dele; cadastre-se para mantê-lo para sempre.",
  },
] as const;

const GUIDES = [
  ["/blog/build-utm-links", "Como montar links UTM"],
  ["/blog/utm-case-sensitivity", "Por que valores UTM diferenciam maiúsculas de minúsculas"],
  ["/blog/utm-for-social-media", "Tags UTM para redes sociais"],
  ["/blog/click-id-vs-utm", "IDs de clique e tags UTM"],
] as const;

function shortenBlocker(authed: boolean, atCap: boolean): "authed" | "cap" | null {
  if (authed) return "authed";
  return atCap ? "cap" : null;
}

const ELSEWHERE = {
  authed: { href: "/links", label: "Encurte no aplicativo" },
  cap: { href: "/signup", label: "Cadastre-se para encurtar" },
} as const;

function Presets({
  fields,
  onPick,
}: {
  fields: UtmFields;
  onPick: (preset: (typeof PRESETS)[number]) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const pill = useSlideTo<HTMLSpanElement>(track, '[aria-pressed="true"]');
  return (
    <div className="min-w-0">
      <span className="mb-1.5 flex min-h-4 items-center text-xs text-muted">Comece de</span>
      <div
        ref={track}
        role="group"
        aria-label="Comece de"
        className="relative flex gap-0.5 rounded-[11px] bg-bg p-0.5 max-sm:flex-wrap sm:w-fit"
      >
        <span
          ref={pill}
          aria-hidden
          data-still=""
          className="pointer-events-none absolute inset-y-0.5 left-0 rounded-[9px] bg-surface-2 smooth-shadow-ring-xs transition-[translate,width,opacity] duration-200 ease-out data-[still]:transition-none max-sm:hidden motion-reduce:transition-none"
        />
        {PRESETS.map((preset) => {
          const on = fields.utmSource === preset.source && fields.utmMedium === preset.medium;
          return (
            <button
              key={preset.label}
              type="button"
              aria-pressed={on}
              onClick={() => onPick(preset)}
              className={cn(
                "relative h-[34px] cursor-pointer rounded-[9px] px-3 text-sm whitespace-nowrap transition-[color,background-color] duration-150 ease-out max-sm:h-10",
                on
                  ? "text-text max-sm:bg-surface-2"
                  : "text-muted [@media(hover:hover)]:hover:text-text",
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function UtmFieldsGrid({
  fields,
  setField,
  sourceError,
  sourceRef,
}: {
  fields: UtmFields;
  setField: (key: UtmKey, value: string) => void;
  sourceError?: string;
  sourceRef: RefObject<HTMLInputElement | null>;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {FIELDS.map(({ key, param, label, placeholder, tip, ...rest }) => (
        <Field
          key={key}
          label={label}
          optional={"optional" in rest}
          tip={`${param}: ${tip}`}
          error={key === "utmSource" ? sourceError : undefined}
        >
          <Input
            ref={key === "utmSource" ? sourceRef : undefined}
            value={fields[key]}
            onChange={(e) => setField(key, e.target.value)}
            placeholder={placeholder}
            autoComplete="off"
            spellCheck={false}
          />
        </Field>
      ))}
    </div>
  );
}

function Templates({
  templates,
  fields,
  onApply,
  onSave,
}: {
  templates: readonly UtmFields[];
  fields: UtmFields;
  onApply: (template: UtmFields) => void;
  onSave: () => void;
}) {
  const current = trimTags(fields);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {templates.length > 0 && <span className="mr-1 text-xs text-muted">Seus modelos</span>}
      {templates.map((template) => {
        const name = templateName(template);
        const on = sameTags(template, current);
        return (
          <span
            key={templateKey(template)}
            className={cn(
              "inline-flex max-w-full items-center rounded-[9px] p-0.5 transition-colors duration-150",
              on ? "bg-surface-2 smooth-shadow-ring-xs" : "bg-bg",
            )}
          >
            <OverflowTip content={name}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onApply(template)}
                className={cn(
                  "h-[30px] max-w-64 cursor-pointer truncate rounded-[7px] pr-1 pl-2.5 text-sm max-sm:h-9",
                  on ? "text-text" : "text-muted [@media(hover:hover)]:hover:text-text",
                )}
              >
                {name}
              </button>
            </OverflowTip>
            <IconButton label={`Remover modelo ${name}`} onClick={() => removeTemplate(template)}>
              <X size={12} />
            </IconButton>
          </span>
        );
      })}
      <Button variant="ghost" size="sm" onClick={onSave}>
        <Plus size={13} /> Salvar como modelo
      </Button>
    </div>
  );
}

function CaseNote({ fields, onTidy }: { fields: UtmFields; onTidy: () => void }) {
  const untidy = FIELDS.find(({ key }) => fields[key].trim() !== tidy(fields[key]));
  return (
    <div className="flex min-h-8 flex-col items-start justify-between gap-1 px-3 pb-1.5 text-xs sm:flex-row sm:items-center sm:gap-3 sm:px-3.5">
      {untidy ? (
        <>
          <p className="min-w-0 text-butter">
            &ldquo;{fields[untidy.key].trim()}&rdquo; e seu gêmeo em minúsculas são reportados como
            dois valores.
          </p>
          <button
            type="button"
            onClick={onTidy}
            className="relative shrink-0 cursor-pointer font-semibold text-butter after:absolute after:-inset-2.5 [@media(hover:hover)]:hover:underline"
          >
            Usar minúsculas e hífens
          </button>
        </>
      ) : (
        <p className="text-muted">
          Montado no seu navegador. Nada do que você digita é enviado para lugar nenhum, a menos que
          você encurte.
        </p>
      )}
    </div>
  );
}

function ShortLinkResult({ link }: { link: AnonLink }) {
  const toast = useToast();
  return (
    <div className="flex flex-col gap-2 rounded-[14px] bg-bg p-1.5 pl-4 motion-safe:animate-value-in sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 flex-col py-1">
        <a
          href={link.url}
          target="_blank"
          rel="noreferrer"
          aria-label="Seu link curto"
          className="truncate font-mono text-sm text-accent [@media(hover:hover)]:hover:underline"
        >
          {link.url.replace(/^https?:\/\//, "")}
        </a>
        <span className="text-xs text-muted">
          Funciona por 24 horas, depois outra pessoa pode ficar com o endereço. Cadastre-se para
          mantê-lo para sempre.
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <CopyButton
          text={link.url}
          label={`Copiar ${link.url}`}
          onCopy={(text) => copyToClipboard(text, toast)}
        />
        <HrefLink
          href="/signup"
          onClick={() => trackCta("utm_page_signup")}
          className={buttonClass({ variant: "primary", className: "max-sm:flex-1" })}
        >
          Manter este link <ArrowRight size={14} />
        </HrefLink>
      </div>
    </div>
  );
}

function useShortener(tagged: string | null, onMade: (link: AnonLink) => void) {
  const toast = useToast();
  const { prime, guarded, challenge } = useTurnstile("anon-link");
  const { authed } = useAudience();
  const [busy, setBusy] = useState(false);
  // Read after mount: storage is not there in the prerendered page.
  const [atCap, setAtCap] = useState(false);
  useEffect(() => setAtCap(storedAnonLinks().length >= MAX_ANON_LINKS), []);
  const blocker = shortenBlocker(authed, atCap);

  useEffect(() => {
    if (tagged && !blocker) prime();
  }, [tagged, blocker, prime]);

  const shorten = async (target: string) => {
    setBusy(true);
    try {
      const link = await shortenAnonymously(target, guarded);
      rememberAnonLink(link, target);
      setAtCap(true);
      onMade(link);
      trackCta("utm_page_shorten");
    } catch (error) {
      toast(errorMessage(error, "Não deu para encurtar esse link"), "error");
    } finally {
      setBusy(false);
    }
  };

  return { busy, blocker, shorten, challenge };
}

type Shortener = ReturnType<typeof useShortener>;

function ShortenAction({
  tagged,
  shortener,
  onNothing,
}: {
  tagged: string | null;
  shortener: Shortener;
  onNothing: () => void;
}) {
  const { busy, blocker, shorten, challenge } = shortener;
  const button = guardedButton(busy, challenge);
  if (blocker) {
    const { href, label } = ELSEWHERE[blocker];
    return (
      <HrefLink
        href={href}
        onClick={() => trackCta("utm_page_signup")}
        className={buttonClass({ variant: "outline" })}
      >
        {label}
      </HrefLink>
    );
  }
  return (
    <Button
      variant="outline"
      onClick={() => (tagged ? void shorten(tagged) : onNothing())}
      disabled={button.disabled}
    >
      <BusyContent busy={button.spinning}>
        {button.waiting ? CHALLENGE_LABEL : "Encurtar"}
      </BusyContent>
    </Button>
  );
}

function TaggedOutput({
  tagged,
  onNothing,
  children,
}: {
  tagged: string | null;
  onNothing: () => void;
  children: ReactNode;
}) {
  const toast = useToast();
  return (
    <div className="flex flex-col gap-2 rounded-[14px] bg-bg bg-[radial-gradient(100%_140%_at_0%_0%,color-mix(in_oklab,var(--accent)_8%,transparent),transparent_60%)] p-1.5 pl-4 sm:flex-row sm:items-center">
      <output
        aria-label="Link marcado"
        className="block min-h-10 min-w-0 flex-1 py-2 font-mono text-sm leading-relaxed break-all"
      >
        {tagged ? (
          <TaggedText tagged={tagged} />
        ) : (
          <span className="font-sans text-muted">Cole um link para começar.</span>
        )}
      </output>
      <div className="flex shrink-0 items-center gap-1.5 max-sm:[&>a]:flex-1 max-sm:[&>button:last-child]:flex-1">
        {tagged ? (
          <CopyButton
            text={tagged}
            label="Copiar link"
            onCopy={(text) => copyToClipboard(text, toast)}
          />
        ) : (
          <IconButton label="Copiar link" onClick={onNothing}>
            <Copy size={12} />
          </IconButton>
        )}
        {children}
      </div>
    </div>
  );
}

function addressReason(address: string): string | null {
  if (!address.trim()) return "Cole um link primeiro";
  return webAddress(address) ? null : "Não é um endereço web";
}

function useUtmForm() {
  const [address, setAddress] = useState("");
  const [fields, setFields] = useState<UtmFields>(EMPTY_UTM);
  return {
    address,
    fields,
    changeAddress: (value: string) => {
      const split = splitTagged(value, fields);
      setAddress(split?.address ?? value);
      if (split) setFields(split.fields);
    },
    setField: (key: UtmKey, value: string) =>
      setFields((current) => ({ ...current, [key]: value })),
    pickPreset: ({ source, medium }: (typeof PRESETS)[number]) =>
      setFields((current) => ({ ...current, utmSource: source, utmMedium: medium })),
    applyTemplate: setFields,
    tidyAll: () =>
      setFields((current) => {
        const next = { ...current };
        for (const { key } of FIELDS) next[key] = tidy(current[key]);
        return next;
      }),
  };
}

function useAddressRefusal(address: string) {
  const [reason, setReason] = useState<string | null>(null);
  const [shakes, setShakes] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  // After the shake remounts the field, so focus lands in the new input.
  useEffect(() => {
    if (shakes) input.current?.focus();
  }, [shakes]);
  return {
    reason,
    shakes,
    input,
    clear: () => setReason(null),
    refuse: () => {
      setReason(addressReason(address));
      setShakes((n) => n + 1);
    },
  };
}

function AddressField({
  value,
  onChange,
  refusal,
}: {
  value: string;
  onChange: (value: string) => void;
  refusal: ReturnType<typeof useAddressRefusal>;
}) {
  return (
    <Field label="URL do site" error={refusal.reason ?? undefined}>
      <div key={refusal.shakes} className={cn(refusal.reason && "motion-safe:animate-shake")}>
        <Input
          ref={refusal.input}
          type="text"
          inputMode="url"
          value={value}
          onChange={(e) => {
            refusal.clear();
            onChange(e.target.value);
          }}
          placeholder="https://exemplo.com.br/oferta-de-primavera"
          autoComplete="off"
          spellCheck={false}
        />
      </div>
    </Field>
  );
}

const MODES = [
  { id: "one", label: "Um link", icon: IconLink },
  { id: "many", label: "Vários links", icon: IconList },
] as const;

type Mode = (typeof MODES)[number]["id"];

function useTemplateSave(fields: UtmFields) {
  const toast = useToast();
  const [error, setError] = useState<string | undefined>();
  const source = useRef<HTMLInputElement>(null);
  return {
    error,
    source,
    clearing:
      <A extends unknown[]>(edit: (...args: A) => void) =>
      (...args: A) => {
        setError(undefined);
        edit(...args);
      },
    save: () => {
      if (!fields.utmSource.trim()) {
        setError("Necessário para um modelo");
        source.current?.focus();
        return;
      }
      if (!saveTemplate(fields)) {
        toast(
          "Não deu para salvar o modelo: o armazenamento deste navegador está desligado ou cheio",
          "error",
        );
        return;
      }
      toast("Modelo salvo");
      trackCta("utm_page_template");
    },
  };
}

function useOneLink(form: ReturnType<typeof useUtmForm>, active: boolean) {
  const refusal = useAddressRefusal(form.address);
  const [made, setMade] = useState<AnonLink | null>(null);
  const tagged = taggedUrl(form.address, form.fields);
  const shortener = useShortener(active ? tagged : null, setMade);
  return { refusal, made, tagged, shortener };
}

type OneLink = ReturnType<typeof useOneLink>;

function OneLinkOutput({ one }: { one: OneLink }) {
  const { refusal, made, tagged, shortener } = one;
  return (
    <>
      <div className="flex flex-col">
        <TurnstileSlot challenge={shortener.challenge} />
        <TaggedOutput tagged={tagged} onNothing={refusal.refuse}>
          {!made && (
            <ShortenAction tagged={tagged} shortener={shortener} onNothing={refusal.refuse} />
          )}
        </TaggedOutput>
      </div>
      {made && <ShortLinkResult link={made} />}
    </>
  );
}

function Builder() {
  const [mode, setMode] = useState<Mode>("one");
  const form = useUtmForm();
  const templates = useUtmTemplates();
  const save = useTemplateSave(form.fields);
  const bulk = useBulkLinks(form.fields, templates);
  const one = useOneLink(form, mode === "one");
  const many = mode === "many";
  const note = many ? bulkNote(bulk.result) : null;

  return (
    <div
      data-utm-builder
      className="flex w-full max-w-4xl flex-col gap-1.5 rounded-[20px] bg-surface p-1.5 text-left smooth-shadow-ring-lg max-sm:-mx-4 max-sm:w-[calc(100%+2rem)]"
    >
      <div className="flex flex-col gap-4 px-3 pt-3 pb-2 sm:px-3.5">
        <Segmented
          label="Montar"
          items={MODES}
          value={mode}
          onChange={(next) => {
            bulk.clearRefusal();
            setMode(next);
          }}
        />
        {many ? (
          <BulkInputs bulk={bulk} />
        ) : (
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <AddressField
              value={form.address}
              onChange={form.changeAddress}
              refusal={one.refusal}
            />
            <Presets fields={form.fields} onPick={form.pickPreset} />
          </div>
        )}

        <UtmFieldsGrid
          fields={form.fields}
          setField={save.clearing(form.setField)}
          sourceError={save.error}
          sourceRef={save.source}
        />
        <Templates
          templates={templates}
          fields={form.fields}
          onApply={save.clearing(form.applyTemplate)}
          onSave={save.save}
        />
      </div>

      {many ? <BulkOutput bulk={bulk} /> : <OneLinkOutput one={one} />}

      {/* Spoken when it changes: a screen reader hears that lines were left out. */}
      <p role="status" className="px-3 text-xs text-butter empty:hidden sm:px-3.5">
        {note}
      </p>
      <CaseNote fields={form.fields} onTidy={form.tidyAll} />
    </div>
  );
}

export function UtmBuilderPage() {
  const { ctaTo, ctaLabel } = useAudience();
  return (
    <MarketingPage
      path="/utm-builder"
      title="Montador de UTM"
      intro="Um montador de UTM e de URLs de campanha para o Google Analytics: marque um link, ou vários de uma vez, para ver qual campanha enviou cada visitante. Sem conta, e nada sai do seu navegador até você encurtar."
      hero={<Builder />}
    >
      <FramedSections>
        <FrameSection title="Para que serve cada parâmetro UTM">
          <dl className="grid max-w-5xl gap-x-10 gap-y-5 text-sm md:grid-cols-2">
            {PARAMETERS.map(([param, meaning, dimension]) => (
              <div key={param} className="flex flex-col gap-1">
                <dt className="font-mono font-bold">{param}</dt>
                <dd className="max-w-prose text-muted">{meaning}</dd>
                <dd className="text-muted">
                  Dimensão do Google Analytics 4: <span className="text-text">{dimension}</span>
                </dd>
              </div>
            ))}
          </dl>
        </FrameSection>

        <FrameSection title="Como o Google Analytics 4 lê suas tags">
          <div className="flex max-w-3xl flex-col gap-4 text-sm text-muted">
            <p>
              Quando um visitante chega a uma página cujo endereço tem tags UTM, o Google Analytics
              4 inicia uma sessão e preenche origem, mídia e campanha a partir delas. Veja em
              Relatórios, depois Aquisição, depois Aquisição de tráfego, e agrupe por Origem/mídia
              da sessão ou Campanha da sessão.
            </p>
            <p>
              Uma tag que você deixar de fora aparece como (não definido). As tags não aparecem nas
              dimensões de caminho da página: o GA4 as deixa fora de Caminho da página + string de
              consulta e as mantém em Local da página.
            </p>
            <p>
              A maioria das outras ferramentas de estatísticas lê as mesmas tags, então um link
              marcado aqui não fica preso ao Google Analytics.
            </p>
          </div>
        </FrameSection>

        <FrameSection title="Mantenha uma grafia por valor">
          <div className="flex max-w-3xl flex-col gap-4 text-sm text-muted">
            <p>
              Os relatórios agrupam pelo texto exato de cada valor. Estes hábitos mantêm uma
              campanha em uma linha.
            </p>
            <ul className="flex list-disc flex-col gap-2 pl-5">
              {NAMING.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
        </FrameSection>

        <FrameSection title="Erros comuns com UTM">
          <dl className="grid max-w-5xl gap-x-10 gap-y-5 text-sm md:grid-cols-2">
            {MISTAKES.map(([name, why]) => (
              <div key={name} className="flex flex-col gap-1">
                <dt className="font-bold">{name}</dt>
                <dd className="max-w-prose text-muted">{why}</dd>
              </div>
            ))}
          </dl>
          <ul className="flex flex-col gap-2 pt-2 text-sm">
            {GUIDES.map(([href, label]) => (
              <li key={href}>
                <a href={href} className="text-accent underline underline-offset-4">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </FrameSection>

        <FrameSection title="Perguntas sobre o montador de UTM">
          <FaqList faqs={FAQS} />
        </FrameSection>

        <FrameRow className="flex flex-col gap-6 px-6 py-12 sm:px-10 md:flex-row md:items-end md:justify-between md:py-16">
          <SplitHeading
            className="text-2xl sm:text-3xl"
            lead="Veja de qual campanha veio cada clique."
            rest="Encurte o link marcado com o EliLink e cada clique é contado por campanha, país e dispositivo, sem guardar endereço IP."
          />
          <HrefLink
            href={ctaTo}
            onClick={() => trackCta("utm_page_signup")}
            className={buttonClass({ variant: "primary", className: "shrink-0 rounded-full px-4" })}
          >
            {ctaLabel}
          </HrefLink>
        </FrameRow>
      </FramedSections>
    </MarketingPage>
  );
}
