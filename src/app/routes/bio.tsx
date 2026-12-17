import { useState, type FormEvent } from "react";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type { BioItem, BioPageDTO } from "@/shared/types";
import { api, ApiError } from "../lib/api";
import { useCurrentOrg } from "../lib/current-org";
import { relativeDate, shortDate } from "../lib/dates";
import { settle, type PageContext } from "../lib/route-preload";
import { NoOrgState } from "../components/no-org";
import { CategoryBadge, CategorySelect, useCategories } from "../components/categories";
import { Select } from "../ui/field";
import { Button, IconButton } from "../ui/button";
import { buttonClass } from "../ui/button-class";
import { cn } from "../ui/cn";
import { ConfirmDialog } from "../ui/confirm-dialog";
import { Field, Input, Textarea } from "../ui/field";
import { ArrowDown, ArrowUp, Copy, ExternalLink, Pencil, Plus, Trash2, X } from "../ui/icons";
import { Badge, Card, EmptyState, Helptip, LoadError, PageHeader } from "../ui/misc";
import { ListPager, usePaged } from "../ui/pagination";
import { Segmented } from "../ui/segmented";
import { SettingsGroup } from "../ui/settings-rows";
import { TableSkeleton } from "../ui/skeleton";
import { BusyContent } from "../ui/spinner";
import { useToast } from "../ui/toast";

type Theme = "primire" | "escuro";

interface Draft {
  id: string | null;
  slug: string;
  title: string;
  description: string;
  avatarUrl: string;
  theme: Theme;
  categoryId: string | null;
  items: BioItem[];
}

interface DraftErrors {
  slug?: string;
  title?: string;
  avatarUrl?: string;
  items?: Record<number, string>;
}

const MAX_ITEMS = 30;
const SLUG_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const EMOJI_PICKS = ["🔗", "💬", "📷", "🛒", "📍", "⭐", "📞", "✉️", "▶️", "🎵"];

const bioQuery = (orgId: string) =>
  queryOptions<BioPageDTO[]>({
    queryKey: ["bioPages", orgId],
    queryFn: () => api(`/orgs/${orgId}/bio`),
    enabled: !!orgId,
  });

export function preload(qc: QueryClient, orgId: string, _page: PageContext) {
  return settle([qc.ensureQueryData(bioQuery(orgId))]);
}

const publicUrl = (slug: string) => `${window.location.origin}/bio/${slug}`;
const themeLabel = (theme: string) => (theme === "escuro" ? "Escuro" : "Primire");
const buttonsLabel = (n: number) => (n === 1 ? "1 botão" : `${n} botões`);

function normalizeUrl(value: string): string {
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(normalizeUrl(value));
    const labels = url.hostname.split(".");
    return labels.length > 1 && labels.at(-1)!.length >= 2;
  } catch {
    return false;
  }
}

function emptyDraft(): Draft {
  return {
    id: null,
    slug: "",
    title: "",
    description: "",
    avatarUrl: "",
    theme: "primire",
    categoryId: null,
    items: [{ label: "", url: "", icon: "🔗" }],
  };
}

function draftOf(page: BioPageDTO): Draft {
  return {
    id: page.id,
    slug: page.slug,
    title: page.title,
    description: page.description,
    avatarUrl: page.avatarUrl,
    theme: page.theme === "escuro" ? "escuro" : "primire",
    categoryId: page.categoryId,
    items: page.items.map((item) => ({ ...item })),
  };
}

function validate(draft: Draft): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.slug.trim()) errors.slug = "Digite o endereço";
  else if (!SLUG_RE.test(draft.slug.trim())) errors.slug = "Só letras, números, - e _";
  if (!draft.title.trim()) errors.title = "Digite o título";
  if (draft.avatarUrl.trim() && !isValidUrl(draft.avatarUrl)) errors.avatarUrl = "URL inválida";
  const itemErrors: Record<number, string> = {};
  draft.items.forEach((item, i) => {
    if (!item.label.trim()) itemErrors[i] = "Digite o texto do botão";
    else if (!isValidUrl(item.url)) itemErrors[i] = "URL inválida";
  });
  if (Object.keys(itemErrors).length) errors.items = itemErrors;
  return errors;
}

function firstErrorId(errors: DraftErrors): string | null {
  if (errors.slug) return "bio-slug";
  if (errors.title) return "bio-title";
  if (errors.avatarUrl) return "bio-avatar";
  const item = errors.items ? Object.keys(errors.items)[0] : undefined;
  return item === undefined ? null : `bio-item-${item}`;
}

export function BioPage() {
  const { org } = useCurrentOrg();
  if (!org)
    return (
      <div className="w-full">
        <PageHeader
          title="Página"
          help="Sua página de links: um endereço só com todos os seus botões."
        />
        <NoOrgState />
      </div>
    );
  const canWrite = org.role !== "viewer" && !org.locked;
  return <BioSection key={org.id} orgId={org.id} canWrite={canWrite} />;
}

function BioSection({ orgId, canWrite }: { orgId: string; canWrite: boolean }) {
  const toast = useToast();
  const qc = useQueryClient();
  const pages = useQuery(bioQuery(orgId));
  const [draft, setDraft] = useState<Draft | null>(null);
  const [deleting, setDeleting] = useState<BioPageDTO | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const categories = useCategories(orgId, "pagina");

  const invalidate = () => qc.invalidateQueries({ queryKey: ["bioPages", orgId] });
  const save = useMutation({
    mutationFn: (body: Omit<Draft, "id"> & { id: string | null }) =>
      body.id
        ? api<BioPageDTO>(`/orgs/${orgId}/bio/${body.id}`, { method: "PATCH", body })
        : api<BioPageDTO>(`/orgs/${orgId}/bio`, { method: "POST", body }),
    onSuccess: async (_page, body) => {
      await invalidate();
      setDraft(null);
      toast(body.id ? "Página salva" : "Página criada");
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/orgs/${orgId}/bio/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await invalidate();
      if (draft?.id === deleting?.id) setDraft(null);
      setDeleting(null);
      toast("Página apagada");
    },
    onError: (e) => toast(e instanceof ApiError ? e.message : "Algo deu errado", "error"),
  });

  const sorted = [...(pages.data ?? [])]
    .filter(
      (page) =>
        categoryFilter === "all" ||
        (categoryFilter === "sem" ? !page.categoryId : page.categoryId === categoryFilter),
    )
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const paged = usePaged(sorted, 10);

  return (
    <div className="w-full">
      <PageHeader
        title="Página"
        help="Página link-na-bio: um endereço público (/bio/seu-nome) com foto, título e botões para WhatsApp, Instagram, loja e o que mais quiser. Cole na bio das redes."
        sub={
          pages.data
            ? `${sorted.length === 1 ? "1 página" : `${sorted.length} páginas`}${canWrite ? "" : " · somente leitura"}`
            : undefined
        }
        action={
          canWrite && !draft ? (
            <Button variant="primary" onClick={() => setDraft(emptyDraft())}>
              <Plus size={15} aria-hidden /> Nova página
            </Button>
          ) : undefined
        }
      />
      <div className="flex flex-col gap-6">
        <div className="w-56 max-w-full">
          <Select
            aria-label="Filtro de categoria"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">Todas as categorias</option>
            <option value="sem">Sem categoria</option>
            {(categories.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.name} ({c.count})
              </option>
            ))}
          </Select>
        </div>
        {draft && (
          <BioForm
            orgId={orgId}
            draft={draft}
            pending={save.isPending}
            onChange={setDraft}
            onCancel={() => setDraft(null)}
            onSave={(body) => save.mutateAsync(body)}
          />
        )}
        {pages.isLoading ? (
          <TableSkeleton rows={3} testId="bio-pages-skeleton" />
        ) : pages.isError && !pages.data ? (
          <LoadError
            title="Não deu para carregar suas páginas"
            onRetry={() => void pages.refetch()}
            retrying={pages.isFetching}
          />
        ) : sorted.length === 0 && !draft ? (
          <EmptyState
            title="Ainda sem página"
            hint="Crie a primeira e cole o endereço na bio do Instagram."
            action={
              canWrite ? (
                <Button variant="primary" onClick={() => setDraft(emptyDraft())}>
                  <Plus size={15} aria-hidden /> Nova página
                </Button>
              ) : undefined
            }
          />
        ) : sorted.length > 0 ? (
          <SettingsGroup title="Suas páginas">
            {paged.slice.map((page) => (
              <BioRow
                key={page.id}
                orgId={orgId}
                page={page}
                canWrite={canWrite}
                editing={draft?.id === page.id}
                onEdit={() => setDraft(draftOf(page))}
                onDelete={() => setDeleting(page)}
              />
            ))}
            <ListPager
              page={paged.page}
              pageSize={paged.pageSize}
              rows={paged.slice.length}
              total={paged.total}
              onPage={paged.setPage}
            />
          </SettingsGroup>
        ) : null}
      </div>
      <ConfirmDialog
        title="Apagar página"
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        confirmLabel="Apagar página"
        danger
        pending={remove.isPending}
      >
        Apagar <span className="font-mono font-bold">/bio/{deleting?.slug}</span>? O endereço para
        de abrir na hora e quem tiver o link salvo cai em página não encontrada.
      </ConfirmDialog>
    </div>
  );
}

function BioRow({
  orgId,
  page,
  canWrite,
  editing,
  onEdit,
  onDelete,
}: {
  orgId: string;
  page: BioPageDTO;
  canWrite: boolean;
  editing: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const toast = useToast();
  const categories = useCategories(orgId, "pagina");
  const category = (categories.data ?? []).find((c) => c.id === page.categoryId);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl(page.slug));
      toast("Endereço copiado");
    } catch {
      toast("Não deu para copiar", "error");
    }
  };
  return (
    <div className={cn("flex min-h-[60px] items-center gap-3 px-4 py-3", editing && "bg-accent/5")}>
      <Avatar url={page.avatarUrl} title={page.title || page.slug} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 truncate text-sm font-semibold">
          {page.title || page.slug} {category && <CategoryBadge category={category} />}
        </p>
        <p className="tnum mt-0.5 truncate text-xs text-muted">
          <span className="font-mono text-accent">/bio/{page.slug}</span> ·{" "}
          {buttonsLabel(page.items.length)} · tema {themeLabel(page.theme)} · atualizada{" "}
          {relativeDate(page.updatedAt)} ({shortDate(page.updatedAt)})
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <a
          href={publicUrl(page.slug)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Abrir página pública /bio/${page.slug}`}
          title="Abrir página pública"
          className={buttonClass({ variant: "ghost", size: "sm", className: "w-8 px-0" })}
        >
          <ExternalLink size={15} aria-hidden />
        </a>
        <IconButton label={`Copiar endereço de /bio/${page.slug}`} onClick={() => void copy()}>
          <Copy size={15} aria-hidden />
        </IconButton>
        {canWrite && (
          <>
            <IconButton label={`Editar /bio/${page.slug}`} onClick={onEdit}>
              <Pencil size={15} aria-hidden />
            </IconButton>
            <IconButton label={`Apagar /bio/${page.slug}`} danger onClick={onDelete}>
              <Trash2 size={15} aria-hidden />
            </IconButton>
          </>
        )}
      </div>
    </div>
  );
}

function Avatar({ url, title, size }: { url: string; title: string; size: "sm" | "lg" }) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const box = size === "lg" ? "size-24 text-3xl" : "size-10 text-sm";
  if (url.trim() && brokenUrl !== url)
    return (
      <img
        src={normalizeUrl(url)}
        alt=""
        onError={() => setBrokenUrl(url)}
        className={cn(box, "shrink-0 rounded-full object-cover ring-2 ring-accent/60")}
      />
    );
  return (
    <span
      aria-hidden
      className={cn(
        box,
        "grid shrink-0 place-items-center rounded-full bg-accent/15 font-bold text-accent ring-2 ring-accent/40",
      )}
    >
      {(title.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

function BioForm({
  orgId,
  draft,
  pending,
  onChange,
  onCancel,
  onSave,
}: {
  orgId: string;
  draft: Draft;
  pending: boolean;
  onChange: (draft: Draft) => void;
  onCancel: () => void;
  onSave: (body: Draft) => Promise<BioPageDTO>;
}) {
  const toast = useToast();
  const [errors, setErrors] = useState<DraftErrors>({});
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  const setItem = (index: number, patch: Partial<BioItem>) =>
    set({ items: draft.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
  const moveItem = (index: number, dir: -1 | 1) => {
    const items = [...draft.items];
    const [item] = items.splice(index, 1);
    items.splice(index + dir, 0, item!);
    set({ items });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pending) return;
    const found = validate(draft);
    setErrors(found);
    const bad = firstErrorId(found);
    if (bad) {
      document.getElementById(bad)?.focus();
      return;
    }
    try {
      await onSave({
        ...draft,
        slug: draft.slug.trim().toLowerCase(),
        title: draft.title.trim(),
        description: draft.description.trim(),
        avatarUrl: draft.avatarUrl.trim() ? normalizeUrl(draft.avatarUrl) : "",
        items: draft.items.map((item) => ({
          label: item.label.trim(),
          url: normalizeUrl(item.url),
          icon: item.icon.trim() || "🔗",
        })),
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrors({ slug: "Já está em uso" });
        document.getElementById("bio-slug")?.focus();
      } else {
        toast(err instanceof ApiError ? err.message : "Algo deu errado", "error");
      }
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <Card className="p-0">
        <div className="flex flex-wrap items-center gap-2 px-4 pt-4 pb-3">
          <h2 className="text-sm font-semibold">{draft.id ? "Editar página" : "Nova página"}</h2>
          <span className="font-mono text-xs text-muted">
            /bio/{draft.slug.trim().toLowerCase() || "…"}
          </span>
          <span className="ml-auto flex gap-2">
            <Button variant="ghost" onClick={onCancel} disabled={pending}>
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={pending}
              aria-busy={pending || undefined}
            >
              <BusyContent busy={pending}>{draft.id ? "Salvar" : "Criar página"}</BusyContent>
            </Button>
          </span>
        </div>
        <div className="grid gap-6 px-4 pb-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Endereço" error={errors.slug}>
                <Input
                  id="bio-slug"
                  value={draft.slug}
                  onChange={(e) => set({ slug: e.target.value })}
                  placeholder="lacolmeia"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="font-mono"
                />
              </Field>
              <Field label="Título" error={errors.title}>
                <Input
                  id="bio-title"
                  value={draft.title}
                  onChange={(e) => set({ title: e.target.value })}
                  placeholder="LaColmeia Impressão 3D"
                  autoComplete="off"
                />
              </Field>
            </div>
            <Field label="Categoria">
              <CategorySelect
                orgId={orgId}
                module="pagina"
                value={draft.categoryId}
                onChange={(categoryId) => set({ categoryId })}
              />
            </Field>
            <Field label="Descrição (opcional)">
              <Textarea
                value={draft.description}
                onChange={(e) => set({ description: e.target.value })}
                placeholder="Peças 3D sob encomenda no Espírito Santo"
                rows={2}
              />
            </Field>
            <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
              <Field label="Foto (URL, opcional)" error={errors.avatarUrl}>
                <Input
                  id="bio-avatar"
                  value={draft.avatarUrl}
                  onChange={(e) => set({ avatarUrl: e.target.value })}
                  placeholder="https://…/foto.jpg"
                  inputMode="url"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </Field>
              <div>
                <span className="mb-1.5 flex min-h-4 items-center gap-1.5 text-xs text-muted">
                  Tema
                  <Helptip
                    text="Primire é o tema claro da marca; Escuro é o fundo verde-escuro. A prévia mostra o resultado na hora."
                    label="Ajuda: tema"
                  />
                </span>
                <Segmented<Theme>
                  label="Tema da página"
                  value={draft.theme}
                  onChange={(theme) => set({ theme })}
                  items={[
                    { id: "primire", label: "Primire" },
                    { id: "escuro", label: "Escuro" },
                  ]}
                />
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center gap-2">
                <h3 className="text-sm font-semibold">Botões</h3>
                <Helptip
                  text="Cada botão abre um endereço: WhatsApp, Instagram, loja, mapa. Use as setas para mudar a ordem; é a ordem que aparece na página."
                  label="Ajuda: botões"
                />
                <Badge className="tnum ml-auto">
                  {draft.items.length} de {MAX_ITEMS}
                </Badge>
              </div>
              <div className="flex flex-col gap-2">
                {draft.items.map((item, i) => (
                  <div key={i} className="rounded-xl bg-surface-2/50 p-2 smooth-shadow-ring-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        value={item.icon}
                        onChange={(e) => setItem(i, { icon: e.target.value })}
                        aria-label={`Ícone do botão ${i + 1}`}
                        maxLength={8}
                        className="w-14 shrink-0 text-center"
                      />
                      <Input
                        id={`bio-item-${i}`}
                        value={item.label}
                        onChange={(e) => setItem(i, { label: e.target.value })}
                        aria-label={`Texto do botão ${i + 1}`}
                        aria-invalid={errors.items?.[i] ? true : undefined}
                        placeholder="Pedir orçamento no WhatsApp"
                        autoComplete="off"
                        className="min-w-40 flex-1"
                      />
                      <span className="flex shrink-0 items-center gap-0.5">
                        <IconButton
                          label={`Subir botão ${i + 1}`}
                          disabled={i === 0}
                          onClick={() => moveItem(i, -1)}
                        >
                          <ArrowUp size={15} aria-hidden />
                        </IconButton>
                        <IconButton
                          label={`Descer botão ${i + 1}`}
                          disabled={i === draft.items.length - 1}
                          onClick={() => moveItem(i, 1)}
                        >
                          <ArrowDown size={15} aria-hidden />
                        </IconButton>
                        <IconButton
                          label={`Remover botão ${i + 1}`}
                          danger
                          onClick={() => set({ items: draft.items.filter((_, j) => j !== i) })}
                        >
                          <X size={15} aria-hidden />
                        </IconButton>
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Input
                        value={item.url}
                        onChange={(e) => setItem(i, { url: e.target.value })}
                        aria-label={`Endereço do botão ${i + 1}`}
                        aria-invalid={errors.items?.[i] ? true : undefined}
                        placeholder="wa.me/5527… ou instagram.com/…"
                        inputMode="url"
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        className="min-w-40 flex-1 font-mono text-xs"
                      />
                      <span
                        className="flex shrink-0 gap-0.5"
                        aria-label={`Ícones rápidos do botão ${i + 1}`}
                      >
                        {EMOJI_PICKS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            aria-label={`Usar ícone ${emoji} no botão ${i + 1}`}
                            aria-pressed={item.icon === emoji}
                            onClick={() => setItem(i, { icon: emoji })}
                            className={cn(
                              "grid size-7 cursor-pointer place-items-center rounded-md text-sm transition-colors hover:bg-surface",
                              item.icon === emoji && "bg-surface ring-1 ring-accent/50",
                            )}
                          >
                            {emoji}
                          </button>
                        ))}
                      </span>
                    </div>
                    {errors.items?.[i] && (
                      <p role="alert" className="mt-1.5 text-xs text-danger">
                        {errors.items[i]}
                      </p>
                    )}
                  </div>
                ))}
              </div>
              <Button
                className="mt-2"
                disabled={draft.items.length >= MAX_ITEMS}
                onClick={() => set({ items: [...draft.items, { label: "", url: "", icon: "🔗" }] })}
              >
                <Plus size={15} aria-hidden /> Adicionar botão
              </Button>
            </div>
          </div>
          <BioPreview draft={draft} />
        </div>
      </Card>
    </form>
  );
}

function BioPreview({ draft }: { draft: Draft }) {
  const dark = draft.theme === "escuro";
  const title = draft.title.trim() || draft.slug.trim() || "Sua página";
  return (
    <div className="mx-auto w-full max-w-[300px] lg:sticky lg:top-4 lg:self-start">
      <p className="mb-2 flex items-center gap-1.5 text-xs text-muted">
        Prévia
        <Helptip
          text="É assim que a página abre no celular de quem tocar no link da sua bio."
          label="Ajuda: prévia"
        />
      </p>
      <div
        aria-hidden
        className="overflow-hidden rounded-[2rem] shadow-[0_0_0_1px_var(--border),0_16px_40px_rgb(0_0_0/0.14)]"
        style={{ background: dark ? "#0f1713" : "#eef2ec", color: dark ? "#edf4ee" : "#1a2b22" }}
      >
        <div className="flex justify-center pt-2">
          <span
            className="h-1.5 w-16 rounded-full"
            style={{ background: dark ? "#2a3a30" : "#c9d4c9" }}
          />
        </div>
        <div className="max-h-[520px] overflow-y-auto px-5 pt-5 pb-6 text-center">
          <div className="flex justify-center">
            <Avatar url={draft.avatarUrl} title={title} size="lg" />
          </div>
          <p className="mt-3 text-lg font-bold text-balance">{title}</p>
          {draft.description.trim() && (
            <p className="mt-1 text-sm text-pretty" style={{ color: dark ? "#bccabd" : "#43584b" }}>
              {draft.description.trim()}
            </p>
          )}
          <div className="mt-5 flex flex-col gap-2.5">
            {draft.items.map((item, i) => (
              <span
                key={i}
                className="flex items-center gap-3 rounded-2xl px-4 py-3.5 text-left text-sm font-semibold shadow-[0_4px_16px_rgb(0_0_0/0.08)]"
                style={{ background: dark ? "#17211b" : "#ffffff" }}
              >
                <span>{item.icon.trim() || "🔗"}</span>
                <span className="min-w-0 truncate">{item.label.trim() || "Botão sem texto"}</span>
              </span>
            ))}
            {draft.items.length === 0 && (
              <p className="text-sm" style={{ color: dark ? "#bccabd" : "#43584b" }}>
                Sem botões ainda
              </p>
            )}
          </div>
          <p className="mt-6 text-xs" style={{ color: dark ? "#bccabd" : "#43584b" }}>
            Feito com EliLink
          </p>
        </div>
      </div>
    </div>
  );
}
