/** Newsletter composer (platform admin). Sends run as a Cloudflare Workflow (worker/newsletter-send.ts). */
import { useId, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { api } from "../../lib/api";
import { settle } from "../../lib/route-preload";
import { errorMessage } from "../../lib/error-message";
import { Button } from "../../ui/button";
import { ConfirmDialog } from "../../ui/confirm-dialog";
import { Field, FieldReason, Input } from "../../ui/field";
import { BusyContent } from "../../ui/spinner";
import { useToast } from "../../ui/toast";
import { SectionHeading, StateLabel, fullNumber, type StateTone } from "./admin-kit";
import { NewsletterEditor } from "./newsletter-editor";
import { AudienceField, audienceTail, filterLabels } from "./newsletter-audience";
import { SchedulePicker, whenWords } from "./newsletter-schedule";
import { PreviewDialog } from "./newsletter-preview";
import { shortDate } from "../../lib/dates";
import {
  EVERYONE,
  MARKETING_LIST_LABELS,
  MARKETING_LISTS,
  type AudienceFilter,
  type MarketingList,
  type NewsletterAudienceCount,
  type NewsletterAnswers,
  type NewsletterDraft,
  type NewsletterPreview,
  type NewsletterSendRow,
  type NewsletterSendState,
  type NewsletterSendStatus,
  type NewsletterStatus,
} from "@/shared/types";

const newsletterQuery = queryOptions<NewsletterStatus>({
  queryKey: ["admin", "newsletter"],
  queryFn: () => api("/admin/newsletter"),
  refetchInterval: (query) =>
    query.state.data?.sends.some(
      (send) =>
        send.status === "sending" ||
        (send.status === "scheduled" && (send.scheduledFor ?? 0) <= Date.now()),
    )
      ? 3000
      : false,
});

const audienceQuery = (list: MarketingList, filter: AudienceFilter) =>
  queryOptions<NewsletterAudienceCount>({
    queryKey: ["admin", "newsletter", "audience", list, filter.stage, filter.plan],
    queryFn: () =>
      api(`/admin/newsletter/audience?${new URLSearchParams({ list, ...filter }).toString()}`),
    placeholderData: keepPreviousData,
  });

export const preload = (qc: QueryClient) =>
  settle([
    qc.ensureQueryData(newsletterQuery),
    qc.ensureQueryData(audienceQuery("news", EVERYONE)),
  ]);

type Problems = { subject?: string; body?: string };

function buttonWithoutLink(editor: Editor | null): boolean {
  let missing = false;
  editor?.state.doc.descendants((node) => {
    if (node.type.name === "button" && !/^https?:\/\/\S/i.test(String(node.attrs.href ?? ""))) {
      missing = true;
    }
    return !missing;
  });
  return missing;
}

const MAX_TEXT = 20_000;

function useComposer(list: MarketingList, audience: AudienceFilter) {
  const qc = useQueryClient();
  const toast = useToast();
  const [subject, setSubjectValue] = useState("");
  const [problems, setProblems] = useState<Problems>({});
  const [busy, setBusy] = useState<"test" | "preview" | "send" | "schedule" | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const editorRef = useRef<Editor | null>(null);
  // One id per composed issue, the send's workflow id: a double click or retry starts nothing new. A ref, nothing shows it.
  const sendId = useRef<string | null>(null);
  // Any other change (subject, body, audience, time) gets a new id: the server answers an old id with the first try's state,
  // so a retry after an edit would never send the edit.
  const lastTry = useRef<string | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  const setSubject = (value: string) => {
    setSubjectValue(value);
    setProblems((p) => ({ ...p, subject: undefined }));
  };
  const bodyChanged = () => setProblems((p) => (p.body ? { ...p, body: undefined } : p));
  const payload = () => ({ list, subject, doc: editorRef.current?.getJSON() });
  const check = () => {
    const found: Problems = {};
    if (!subject.trim()) found.subject = "Adicione um assunto";
    const text = editorRef.current?.getText() ?? "";
    if (!text.trim()) found.body = "Escreva o e-mail";
    else if (text.length > MAX_TEXT) found.body = "O e-mail está longo demais";
    else if (buttonWithoutLink(editorRef.current)) found.body = "Um botão precisa de um link";
    setProblems(found);
    if (found.subject) formRef.current?.querySelector<HTMLElement>('[name="subject"]')?.focus();
    else if (found.body) editorRef.current?.commands.focus();
    return Object.keys(found).length === 0;
  };
  const run = async (
    kind: "test" | "preview" | "send" | "schedule",
    send: () => Promise<string | null>,
  ) => {
    setBusy(kind);
    try {
      const said = await send();
      if (said) toast(said);
      return true;
    } catch (error) {
      toast(errorMessage(error), "error");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const sendTest = async () => {
    if (!check()) return;
    await run("test", async () => {
      await api("/admin/newsletter/test", { method: "POST", body: payload() });
      return "Teste enviado para você";
    });
  };
  const showPreview = async () => {
    if (!check()) return;
    await run("preview", async () => {
      const { html } = await api<NewsletterPreview>("/admin/newsletter/preview", {
        method: "POST",
        body: payload(),
      });
      setPreview(html);
      return null;
    });
  };
  const send = (scheduledFor?: number) =>
    run(scheduledFor ? "schedule" : "send", async () => {
      const issue = { ...payload(), audience, ...(scheduledFor && { scheduledFor }) };
      const tried = JSON.stringify(issue);
      if (tried !== lastTry.current) sendId.current = null;
      lastTry.current = tried;
      const state = await api<NewsletterSendState>("/admin/newsletter/send", {
        method: "POST",
        body: { ...issue, sendId: (sendId.current ??= crypto.randomUUID()) },
      });
      await qc.invalidateQueries({ queryKey: ["admin", "newsletter"] });
      setSubjectValue("");
      editorRef.current?.commands.clearContent();
      sendId.current = null;
      lastTry.current = null;
      return state.scheduledFor ? `Agendado para ${whenWords(state.scheduledFor)}` : "Enviando";
    });

  const load = (draft: NewsletterDraft) => {
    setSubjectValue(draft.subject);
    editorRef.current?.commands.setContent(draft.doc);
    setProblems({});
    sendId.current = null;
    lastTry.current = null;
    formRef.current?.querySelector<HTMLElement>('[name="subject"]')?.focus();
  };
  const isEmpty = () => !subject.trim() && !(editorRef.current?.getText() ?? "").trim();

  return {
    subject,
    problems,
    busy,
    preview,
    editorRef,
    formRef,
    setSubject,
    bodyChanged,
    check,
    sendTest,
    showPreview,
    closePreview: () => setPreview(null),
    send,
    load,
    isEmpty,
  };
}

function answersLine(answers: NewsletterAnswers): string {
  const { onboarding, prompt, settings } = answers.yes;
  const yes = onboarding + prompt + settings;
  return [
    `${fullNumber(yes)} disseram sim (${fullNumber(onboarding)} na introdução, ${fullNumber(prompt)} pela caixa de diálogo, ${fullNumber(settings)} em Ajustes)`,
    `${fullNumber(answers.no)} disseram não`,
    `${fullNumber(answers.unasked)} ainda não foram perguntados`,
  ].join(", ");
}

function Answers({ status }: { status: NewsletterStatus }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-1.5">
      <h3 id={headingId} className="text-sm font-semibold">
        Respostas
      </h3>
      <dl className="flex flex-col gap-1 text-xs text-muted">
        {MARKETING_LISTS.map((id) => (
          <div key={id} className="flex flex-col sm:flex-row sm:gap-1.5">
            <dt className="shrink-0 font-medium text-text">{MARKETING_LIST_LABELS[id]}</dt>
            <dd className="tabular-nums">{answersLine(status.answers[id])}.</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const STATUS = {
  scheduled: { tone: "warn", label: "Agendado" },
  sending: { tone: "warn", label: "Enviando" },
  sent: { tone: "ok", label: "Enviado" },
  cancelled: { tone: "quiet", label: "Cancelado" },
  failed: { tone: "bad", label: "Falhou" },
} satisfies Record<NewsletterSendStatus, { tone: StateTone; label: string }>;

function sendLine(send: NewsletterSendRow): string {
  const who = [MARKETING_LIST_LABELS[send.list], ...filterLabels(send.audience)].join(" · ");
  const when = send.scheduledFor ?? send.createdAt;
  switch (send.status) {
    case "scheduled":
      return `${who} · vai ${whenWords(when)}`;
    case "sending":
      return `${who} · ${fullNumber(send.sent)} até agora`;
    case "cancelled":
      return `${who} · estava marcado para ${shortDate(when)}`;
    case "sent":
    case "failed":
      return `${who} · ${shortDate(send.finishedAt ?? when)} · para ${fullNumber(send.sent)}`;
  }
}

const isOver = (status: NewsletterSendStatus) =>
  status === "sent" || status === "failed" || status === "cancelled";

function SendHistory({
  sends,
  onDuplicate,
  duplicating,
}: {
  sends: NewsletterSendRow[];
  onDuplicate: (send: NewsletterSendRow) => void;
  duplicating: string | null;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const cancel = useMutation({
    mutationFn: (id: string) =>
      api<NewsletterSendState>(`/admin/newsletter/sends/${id}/cancel`, { method: "POST" }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin", "newsletter"] });
      toast("Envio cancelado");
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });
  return (
    <section aria-labelledby="sends-heading" className="flex flex-col gap-2">
      <h3 id="sends-heading" className="text-sm font-semibold">
        Envios
      </h3>
      {sends.length === 0 ? (
        <p className="text-sm text-muted">Nada enviado ou agendado ainda.</p>
      ) : (
        <ol className="rounded-xl bg-surface smooth-shadow-ring-xs [&>*+*]:shadow-[inset_0_1px_0_var(--border)]">
          {sends.map((send) => (
            <li key={send.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5 max-sm:basis-full">
                <span className="truncate text-sm font-medium" title={send.subject}>
                  {send.subject}
                </span>
                <span className="text-xs text-muted tabular-nums">
                  {sendLine(send)}
                  {send.sentBy && (
                    <>
                      {" · "}
                      <span className="whitespace-nowrap">
                        por <span className="font-mono">{send.sentBy}</span>
                      </span>
                    </>
                  )}
                </span>
              </span>
              <StateLabel tone={STATUS[send.status].tone}>{STATUS[send.status].label}</StateLabel>
              {send.status === "scheduled" && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="max-sm:ml-auto"
                  disabled={cancel.isPending}
                  aria-label={`Cancelar ${send.subject}`}
                  onClick={() => cancel.mutate(send.id)}
                >
                  <BusyContent busy={cancel.isPending && cancel.variables === send.id}>
                    Cancelar
                  </BusyContent>
                </Button>
              )}
              {isOver(send.status) && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="max-sm:ml-auto"
                  disabled={duplicating !== null}
                  aria-label={`Duplicar ${send.subject}`}
                  onClick={() => onDuplicate(send)}
                >
                  <BusyContent busy={duplicating === send.id}>Duplicar</BusyContent>
                </Button>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function IssueFields({ composer }: { composer: ReturnType<typeof useComposer> }) {
  const { subject, problems, editorRef, setSubject, bodyChanged } = composer;
  const labelId = useId();
  const reasonId = useId();
  return (
    <>
      <Field label="Assunto" error={problems.subject}>
        <Input
          name="subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          maxLength={150}
        />
      </Field>
      {/* Not a Field: that is a <label>, and a label around an editor with menus forwards their clicks. */}
      <div className="min-w-0">
        <span className="mb-1.5 flex min-h-4 items-center gap-1.5 text-xs text-muted">
          <span id={labelId} className="shrink-0">
            Mensagem
          </span>
          {problems.body && <FieldReason id={reasonId} reason={problems.body} />}
        </span>
        <NewsletterEditor
          editorRef={editorRef}
          labelId={labelId}
          reasonId={reasonId}
          invalid={Boolean(problems.body)}
          onChange={bodyChanged}
        />
        <span className="mt-1 block text-xs text-muted">
          Selecione texto para formatar ou adicionar um link. Digite / para um título, lista,
          divisor ou botão.
        </span>
      </div>
    </>
  );
}

function useDuplicate(load: (draft: NewsletterDraft) => void, isEmpty: () => boolean) {
  const toast = useToast();
  const [duplicating, setDuplicating] = useState<string | null>(null);
  const [replacing, setReplacing] = useState<NewsletterDraft | null>(null);
  const apply = (draft: NewsletterDraft) => {
    load(draft);
    setReplacing(null);
    toast("Copiado para o editor");
  };
  const duplicate = async (row: NewsletterSendRow) => {
    setDuplicating(row.id);
    try {
      const draft = await api<NewsletterDraft>(`/admin/newsletter/sends/${row.id}`);
      if (isEmpty()) apply(draft);
      else setReplacing(draft);
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setDuplicating(null);
    }
  };
  return {
    duplicating,
    replacing,
    duplicate,
    confirm: () => replacing && apply(replacing),
    cancel: () => setReplacing(null),
  };
}

function ReplaceDraftDialog({ copy }: { copy: ReturnType<typeof useDuplicate> }) {
  return (
    <ConfirmDialog
      title="Substituir o rascunho"
      open={copy.replacing !== null}
      onClose={copy.cancel}
      onConfirm={copy.confirm}
      confirmLabel="Substituir"
    >
      <p>
        Isso coloca “{copy.replacing?.subject}” no lugar do assunto e da mensagem que você escreveu.
      </p>
    </ConfirmDialog>
  );
}

function SendingOff() {
  return (
    <p className="text-sm text-muted">
      O envio está desligado. Defina NEWSLETTER_FROM e a chave do provedor de e-mail primeiro.
    </p>
  );
}

export function AdminNewsletterPage() {
  const status = useQuery(newsletterQuery).data;
  const [list, setList] = useState<MarketingList>("news");
  const [filter, setFilter] = useState<AudienceFilter>(EVERYONE);
  const audience = useQuery(audienceQuery(list, filter));
  const count = audience.data?.count;
  const composer = useComposer(list, filter);
  const { busy, check, sendTest, showPreview, send, formRef } = composer;
  const [confirming, setConfirming] = useState(false);
  const pickList = (next: MarketingList) => {
    if (next === list || busy !== null) return;
    setList(next);
  };
  const pickFilter = (next: AudienceFilter) => {
    if (busy !== null) return;
    setFilter(next);
  };
  const copy = useDuplicate((draft) => {
    setList(draft.list);
    setFilter(draft.audience);
    composer.load(draft);
  }, composer.isEmpty);
  const locked = !status?.configured || busy !== null;
  const reach = count ?? 0;

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <SectionHeading>Newsletter</SectionHeading>
      {status?.configured === false && <SendingOff />}
      <form
        ref={formRef}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          // The editor's link and button forms sit inside this one, and React bubbles their submit here. Only this form's own counts.
          if (event.target !== event.currentTarget) return;
          if (check()) setConfirming(true);
        }}
      >
        <AudienceField
          list={list}
          filter={filter}
          counted={audience.data}
          stale={audience.isPlaceholderData}
          disabled={busy !== null}
          onList={pickList}
          onFilter={pickFilter}
        />
        <IssueFields composer={composer} />
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1 sm:-ml-2.5">
            <Button variant="ghost" disabled={busy !== null} onClick={() => void showPreview()}>
              <BusyContent busy={busy === "preview"}>Pré-visualizar</BusyContent>
            </Button>
            <Button variant="ghost" disabled={locked} onClick={() => void sendTest()}>
              <BusyContent busy={busy === "test"}>Enviar teste para mim</BusyContent>
            </Button>
          </div>
          <div className="ml-auto flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
            <SchedulePicker
              disabled={locked}
              busy={busy === "schedule"}
              onOpen={check}
              onSchedule={(at) => send(at)}
            />
            <Button type="submit" variant="primary" disabled={locked || reach === 0}>
              Enviar agora
            </Button>
          </div>
        </div>
      </form>

      <ConfirmDialog
        title="Enviar newsletter"
        open={confirming}
        onClose={() => busy === null && setConfirming(false)}
        onConfirm={() => void send().then((sent) => sent && setConfirming(false))}
        confirmLabel={`Enviar para ${fullNumber(reach)}`}
        pending={busy === "send"}
      >
        <p>
          Isso envia e-mail para {fullNumber(reach)} {audienceTail(reach, list, filter)} agora. Não
          pode ser recolhido.
        </p>
      </ConfirmDialog>

      <PreviewDialog
        html={composer.preview}
        subject={composer.subject}
        onClose={composer.closePreview}
      />

      <ReplaceDraftDialog copy={copy} />

      <SendHistory
        sends={status?.sends ?? []}
        onDuplicate={(row) => void copy.duplicate(row)}
        duplicating={copy.duplicating}
      />
      {status && <Answers status={status} />}
    </div>
  );
}
