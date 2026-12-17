import { useState, useEffect, useRef, type ComponentType, type ReactNode } from "react";
import { errorMessage } from "@/app/lib/error-message";
import { useForm } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import {
  linkQuotaUsageQuery,
  useCurrentUser,
  useDomainMutations,
  useLinkHost,
  useLinkQuotaUsage,
} from "../lib/hooks";
import { canAdminOrg, canWriteOrg, preloadOrgDomains, useOrgLimits } from "../lib/org-limits";
import { settle, type PageContext } from "../lib/route-preload";
import { HrefLink } from "../lib/router-search";
import { Check, ChevronsUpDown, Pencil, Plus, Trash2 } from "@/app/ui/icons";
import { IconBolt, IconHistory, IconTarget, IconTemplate } from "@tabler/icons-react";
import * as v from "valibot";
import { lookup } from "@/shared/lookup";
import { Menu, MenuItem } from "../ui/menu";
import { buttonClass } from "../ui/button-class";
import { withErrorToast } from "../lib/mutation-toast";
import { useCurrentOrg } from "../lib/current-org";
import { api } from "../lib/api";
import { displayHost } from "../lib/display-url";
import type { JsonValue, OrgRole, OrgTrackingDTO, UserOrg } from "@/shared/types";
import { Button, IconButton } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { Field, Input, Select } from "../ui/field";
import { Helptip, LoadError, PageHeader } from "../ui/misc";
import { CursorPager, ListPager, usePaged } from "../ui/pagination";
import { SettingsGroup, SettingsRow } from "../ui/settings-rows";
import { BusyContent } from "../ui/spinner";
import { useToast } from "../ui/toast";
import { CopyButton } from "../ui/copy-button";
import { ConfirmDialog } from "../ui/confirm-dialog";
import { copyToClipboard } from "../lib/clipboard";
import { QrDefaultsCard } from "../components/qr-defaults-card";
import { CategoriesManager, CategorySelect } from "../components/categories";
import { NoOrgState } from "../components/no-org";
import { OrganizationSkeleton } from "../components/skeletons";
import { orgNameSchema } from "../lib/schemas";
import posthog from "../lib/posthog";

type OrgNameForm = { name: string };

function isOrgOwner(isPlatformAdmin: boolean, role: OrgRole | undefined): boolean {
  return isPlatformAdmin || role === "owner";
}

function useOrgRenameForm(org: UserOrg | null) {
  const qc = useQueryClient();
  const toast = useToast();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { isSubmitting },
  } = useForm<OrgNameForm>({
    resolver: valibotResolver(orgNameSchema),
    defaultValues: { name: "" },
  });
  const resetOrgId = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!org) {
      resetOrgId.current = undefined;
      return;
    }
    if (resetOrgId.current === org.id) return;
    resetOrgId.current = org.id;
    reset({ name: org.name });
  }, [org, reset]);

  const currentName = watch("name");

  const rename = handleSubmit(
    async (data) => {
      try {
        await api(`/orgs/${org?.id ?? ""}`, { method: "PATCH", body: { name: data.name } });
        await qc.invalidateQueries({ queryKey: ["user"] });
        posthog.capture("organization_renamed");
        toast("Organização renomeada");
      } catch (e) {
        toast(errorMessage(e), "error");
      }
    },
    (errors) => toast(errors.name?.message ?? "Digite um nome para a organização", "error"),
  );

  return { register, rename, currentName, isSubmitting, clearName: () => reset({ name: "" }) };
}

function useDeleteOrgFlow(orgId: string, clearNameField: () => void) {
  const qc = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [confirmName, setConfirmName] = useState("");
  const [pending, setPending] = useState(false);

  const close = () => {
    setOpen(false);
    setConfirmName("");
  };

  const deleteOrg = async () => {
    setPending(true);
    try {
      await api(`/orgs/${orgId}`, { method: "DELETE" });
      posthog.capture("organization_deleted");
      close();
      clearNameField();
      toast("Organização apagada");
      await qc.refetchQueries({ queryKey: ["user"] });
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setPending(false);
    }
  };

  return { open, setOpen, close, confirmName, setConfirmName, pending, deleteOrg };
}

/** Only serving domains are offered, so the choice cannot point at one that resolves nowhere (#69). */
function DefaultDomainRow({ orgId, canChange }: { orgId: string; canChange: boolean }) {
  const toast = useToast();
  const linkHost = useLinkHost();
  const { activeDomains, defaultDomainId, limits, canListDomains } = useOrgLimits();
  const { setDefault } = useDomainMutations(orgId);
  const options = [
    { id: "", host: linkHost, note: "compartilhado" },
    ...activeDomains.map((d) => ({ id: d.id, host: displayHost(d.hostname), note: "" })),
  ];
  const current = options.find((o) => o.id === (defaultDomainId ?? "")) ?? options[0];
  const choose = (id: string) => {
    if (id === (defaultDomainId ?? "")) return;
    const next = options.find((o) => o.id === id);
    setDefault.mutate(id || null, {
      onSuccess: () => {
        posthog.capture("domain_default_set", { cleared: !id });
        toast(`Links novos vão usar ${next?.host ?? linkHost}`);
      },
      onError: withErrorToast(toast),
    });
  };
  const face = (
    <>
      <span className="truncate font-mono text-[13px]">{current.host}</span>
      <ChevronsUpDown size={14} className="shrink-0 text-muted" aria-hidden />
    </>
  );
  return (
    <SettingsRow
      label="Domínio padrão"
      hint="Onde os links novos começam. Cada link pode mudar isso."
    >
      {canChange && activeDomains.length > 0 ? (
        <div className="w-full sm:w-80">
          <Menu
            label="Domínio padrão"
            trigger={
              <span className="flex h-9 w-full items-center justify-between gap-2 rounded-lg bg-surface px-3 smooth-shadow-ring-xs transition-[box-shadow] duration-150 [@media(hover:hover)]:hover:shadow-[0_0_0_1px_var(--accent)]">
                {face}
              </span>
            }
          >
            {options.map((o) => (
              <MenuItem key={o.id || "shared"} onClick={() => choose(o.id)}>
                <span className="w-4">
                  {o.id === current.id && <Check size={13} className="text-accent" />}
                </span>
                <span className="truncate font-mono text-[13px]">{o.host}</span>
                {o.note && <span className="ml-auto pl-3 text-xs text-muted">{o.note}</span>}
              </MenuItem>
            ))}
          </Menu>
        </div>
      ) : (
        <>
          <span className="font-mono text-[13px]">{current.host}</span>
          {canChange && canListDomains && limits.domains > 0 && (
            <HrefLink href="/domains" className={buttonClass({ variant: "ghost", size: "sm" })}>
              Adicionar um domínio
            </HrefLink>
          )}
        </>
      )}
    </SettingsRow>
  );
}

function OrgRows({
  orgId,
  isOwner,
  canAdmin,
  register,
  rename,
  currentName,
  isSubmitting,
}: {
  orgId: string;
  isOwner: boolean;
  canAdmin: boolean;
  register: ReturnType<typeof useOrgRenameForm>["register"];
  rename: () => void;
  currentName: string | undefined;
  isSubmitting: boolean;
}) {
  const toast = useToast();
  return (
    <SettingsGroup>
      <SettingsRow label="Nome" hint={isOwner ? undefined : "Só o dono pode renomear."}>
        <form
          className="flex w-full items-center gap-2 sm:w-auto"
          onSubmit={(e) => {
            e.preventDefault();
            rename();
          }}
        >
          <Input
            {...register("name")}
            aria-label="Nome da organização"
            disabled={!isOwner}
            className="min-w-0 flex-1 sm:w-60 sm:flex-none"
          />
          {isOwner && (
            <Button type="submit" disabled={!currentName?.trim() || isSubmitting}>
              <BusyContent busy={isSubmitting}>Salvar</BusyContent>
            </Button>
          )}
        </form>
      </SettingsRow>
      <DefaultDomainRow orgId={orgId} canChange={canAdmin} />
      <SettingsRow label="ID da organização" hint="Para a API.">
        <span className="font-mono text-[13px]">{orgId}</span>
        <CopyButton
          text={orgId}
          label="Copiar ID da organização"
          onCopy={(text) => copyToClipboard(text, toast)}
        />
      </SettingsRow>
    </SettingsGroup>
  );
}

function deleteHint(links: number | undefined, domains: number): string {
  if (links === undefined) return "Os links e domínios dela param de funcionar na hora.";
  const linkPart = links === 1 ? "1 link" : `${links.toLocaleString("pt-BR")} links`;
  if (domains === 0) return `Os ${linkPart} dela param de funcionar na hora.`;
  return `Os ${linkPart} e ${domains === 1 ? "1 domínio" : `${domains} domínios`} dela param de funcionar na hora.`;
}

function DeleteOrgGroup({ orgId, onDelete }: { orgId: string; onDelete: () => void }) {
  const links = useLinkQuotaUsage(orgId).data?.count;
  const domains = useOrgLimits().domains.data?.length ?? 0;
  // The only organization somebody belongs to can't be deleted (the Worker refuses it too).
  const only = (useCurrentUser().data?.orgs.length ?? 0) <= 1;
  return (
    <SettingsGroup danger>
      {only ? (
        <SettingsRow
          label="Apagar organização"
          hint="Esta é sua única organização. Para sair do EliLink, apague sua conta."
        >
          <HrefLink href="/settings" className={buttonClass({ variant: "outline" })}>
            Ir para Ajustes
          </HrefLink>
        </SettingsRow>
      ) : (
        <SettingsRow label="Apagar organização" hint={deleteHint(links, domains)}>
          <Button variant="danger" onClick={onDelete} aria-label="Apagar organização">
            Apagar
          </Button>
        </SettingsRow>
      )}
    </SettingsGroup>
  );
}

function DeleteOrgDialog({
  org,
  flow,
}: {
  org: UserOrg;
  flow: ReturnType<typeof useDeleteOrgFlow>;
}) {
  const toast = useToast();
  return (
    <ConfirmDialog
      title="Apagar organização"
      open={flow.open}
      onClose={flow.close}
      onConfirm={flow.deleteOrg}
      confirmLabel="Apagar organização"
      danger
      pending={flow.pending}
      confirmDisabled={flow.confirmName.trim() !== org.name}
    >
      <div>
        <p className="mb-4 text-sm">
          Isso apaga permanentemente <span className="font-bold text-accent">{org.name}</span>:
          todos os links, domínios personalizados e todo o histórico de cliques. Os links curtos
          param de funcionar imediatamente. Isso não pode ser desfeito.
        </p>
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-sm text-muted">
            <span>Para confirmar, digite</span>
            <code className="rounded bg-bg px-1.5 py-0.5 text-text">{org.name}</code>
            <CopyButton
              text={org.name}
              label="Copiar nome da organização"
              onCopy={(text) => copyToClipboard(text, toast)}
            />
          </div>
          <Input
            value={flow.confirmName}
            onChange={(e) => flow.setConfirmName(e.target.value)}
            placeholder={org.name}
            aria-label={`Digite ${org.name} para confirmar a exclusão`}
            autoFocus
          />
        </div>
      </div>
    </ConfirmDialog>
  );
}

function OrgSection({
  icon: Icon,
  title,
  help,
  action,
  children,
}: {
  icon: ComponentType<{ size?: number; className?: string }>;
  title: string;
  help: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <Icon size={15} className="shrink-0 text-accent" />
        <h2 className="text-sm font-semibold">{title}</h2>
        <Helptip text={help} label={`Ajuda: ${title}`} />
        {action && <div className="ml-auto">{action}</div>}
      </div>
      {children}
    </section>
  );
}

function SectionLoading({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-surface px-4 py-6 text-sm text-muted smooth-shadow-ring-xs">
      <BusyContent busy>{label}</BusyContent>
    </div>
  );
}

interface TrackingPatch {
  pixelCategoryId: string | null;
  webhookCategoryId: string | null;
  metaPixelId: string;
  googleTagId: string;
  webhookUrl: string;
  webhookSecret?: string;
}

/** Pixel Meta/Google e webhook: o segredo nunca volta do servidor, só se existe um salvo. */
function TrackingSection({ orgId, canAdmin }: { orgId: string; canAdmin: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const query = useQuery({
    queryKey: ["org-tracking", orgId],
    queryFn: () => api<OrgTrackingDTO>(`/orgs/${orgId}/tracking`),
    enabled: !!orgId,
  });
  const [form, setForm] = useState<{
    pixelCategoryId: string | null;
    webhookCategoryId: string | null;
    metaPixelId: string;
    googleTagId: string;
    webhookUrl: string;
    secret: string;
  }>({
    pixelCategoryId: null,
    webhookCategoryId: null,
    metaPixelId: "",
    googleTagId: "",
    webhookUrl: "",
    secret: "",
  });
  const [saved, setSaved] = useState<{
    pixelCategoryId: string | null;
    webhookCategoryId: string | null;
    metaPixelId: string;
    googleTagId: string;
    webhookUrl: string;
  }>({
    pixelCategoryId: null,
    webhookCategoryId: null,
    metaPixelId: "",
    googleTagId: "",
    webhookUrl: "",
  });
  const [urlError, setUrlError] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const loadedFor = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!query.data || loadedFor.current === orgId) return;
    loadedFor.current = orgId;
    const { metaPixelId, googleTagId, webhookUrl, pixelCategoryId, webhookCategoryId } = query.data;
    setForm({
      pixelCategoryId,
      webhookCategoryId,
      metaPixelId,
      googleTagId,
      webhookUrl,
      secret: "",
    });
    setSaved({ pixelCategoryId, webhookCategoryId, metaPixelId, googleTagId, webhookUrl });
  }, [query.data, orgId]);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (key === "webhookUrl") setUrlError("");
  };
  const dirty =
    form.pixelCategoryId !== saved.pixelCategoryId ||
    form.webhookCategoryId !== saved.webhookCategoryId ||
    form.metaPixelId !== saved.metaPixelId ||
    form.googleTagId !== saved.googleTagId ||
    form.webhookUrl !== saved.webhookUrl ||
    form.secret !== "";

  const save = async () => {
    const webhookUrl = form.webhookUrl.trim();
    if (webhookUrl && !/^https?:\/\//i.test(webhookUrl)) {
      setUrlError("Comece com https://");
      return;
    }
    setSaving(true);
    try {
      const body: TrackingPatch = {
        pixelCategoryId: form.pixelCategoryId,
        webhookCategoryId: form.webhookCategoryId,
        metaPixelId: form.metaPixelId.trim(),
        googleTagId: form.googleTagId.trim(),
        webhookUrl,
      };
      // Segredo vazio quer dizer "não mexe": apagar o segredo é só pelo Limpar.
      if (form.secret.trim()) body.webhookSecret = form.secret.trim();
      await api(`/orgs/${orgId}/tracking`, { method: "PATCH", body });
      const next = {
        pixelCategoryId: form.pixelCategoryId,
        webhookCategoryId: form.webhookCategoryId,
        metaPixelId: form.metaPixelId.trim(),
        googleTagId: form.googleTagId.trim(),
        webhookUrl,
      };
      setSaved(next);
      setForm({ ...next, secret: "" });
      await qc.invalidateQueries({ queryKey: ["org-tracking", orgId] });
      toast("Pixel e webhook salvos");
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    if (!saved.webhookUrl) {
      toast("Salve a URL do webhook antes de testar", "error");
      return;
    }
    if (form.webhookUrl.trim() !== saved.webhookUrl || form.secret) {
      toast("Salve as mudanças antes de testar o webhook", "error");
      return;
    }
    setTesting(true);
    try {
      const res = await api<{ ok: boolean; status: number }>(
        `/orgs/${orgId}/tracking/test-webhook`,
        { method: "POST" },
      );
      if (res.ok) toast(`Webhook respondeu ${res.status}. Tudo certo.`);
      else
        toast(
          res.status === 0
            ? "O webhook não respondeu. Confira a URL."
            : `O webhook respondeu ${res.status}. Confira o destino.`,
          "error",
        );
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setTesting(false);
    }
  };

  const clear = async () => {
    setClearing(true);
    try {
      await api(`/orgs/${orgId}/tracking`, {
        method: "PATCH",
        body: {
          pixelCategoryId: null,
          webhookCategoryId: null,
          metaPixelId: "",
          googleTagId: "",
          webhookUrl: "",
          webhookSecret: "",
        },
      });
      setForm({
        pixelCategoryId: null,
        webhookCategoryId: null,
        metaPixelId: "",
        googleTagId: "",
        webhookUrl: "",
        secret: "",
      });
      setSaved({
        pixelCategoryId: null,
        webhookCategoryId: null,
        metaPixelId: "",
        googleTagId: "",
        webhookUrl: "",
      });
      setConfirmClear(false);
      await qc.invalidateQueries({ queryKey: ["org-tracking", orgId] });
      toast("Pixel e webhook apagados");
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setClearing(false);
    }
  };

  const hasSecret = query.data?.hasWebhookSecret ?? false;
  const fieldClass = "w-full font-mono text-[13px] sm:w-80";
  return (
    <OrgSection
      icon={IconTarget}
      title="Pixel e webhook"
      help="O pixel mede os cliques nas suas campanhas. O webhook avisa o seu sistema a cada clique, com assinatura quando há segredo."
    >
      {query.isPending ? (
        <SectionLoading label="Carregando pixel e webhook" />
      ) : query.isError ? (
        <LoadError
          title="Não deu para carregar o pixel e o webhook"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <SettingsGroup>
          <SettingsRow label="Pixel da Meta" hint="O número do pixel, só dígitos.">
            <Input
              value={form.metaPixelId}
              onChange={set("metaPixelId")}
              placeholder="123456789012345"
              aria-label="Pixel da Meta"
              disabled={!canAdmin}
              className={fieldClass}
            />
          </SettingsRow>
          <SettingsRow label="Tag do Google" hint="GTM- ou G-, como está no Google.">
            <Input
              value={form.googleTagId}
              onChange={set("googleTagId")}
              placeholder="GTM-XXXXXXX"
              aria-label="Tag do Google"
              disabled={!canAdmin}
              className={fieldClass}
            />
          </SettingsRow>
          <SettingsRow
            label="Categoria do pixel"
            hint="Organize pixel e tag por campanha ou cliente."
          >
            <CategorySelect
              orgId={orgId}
              module="pixel"
              value={form.pixelCategoryId}
              onChange={(pixelCategoryId) => setForm((f) => ({ ...f, pixelCategoryId }))}
              label="Categoria do pixel"
            />
          </SettingsRow>
          <SettingsRow label="URL do webhook" hint={urlError || "Recebe um aviso a cada clique."}>
            <Input
              value={form.webhookUrl}
              onChange={set("webhookUrl")}
              placeholder="https://seusistema.com.br/webhook"
              aria-label="URL do webhook"
              aria-invalid={urlError ? true : undefined}
              disabled={!canAdmin}
              className={fieldClass}
            />
          </SettingsRow>
          <SettingsRow
            label="Categoria do webhook"
            hint="Organize webhooks por sistema ou cliente."
          >
            <CategorySelect
              orgId={orgId}
              module="webhook"
              value={form.webhookCategoryId}
              onChange={(webhookCategoryId) => setForm((f) => ({ ...f, webhookCategoryId }))}
              label="Categoria do webhook"
            />
          </SettingsRow>
          <SettingsRow
            label="Segredo do webhook"
            hint={
              hasSecret
                ? "Há um segredo salvo. Digite outro para trocar."
                : "Assina cada aviso para o seu sistema conferir."
            }
          >
            <Input
              type="password"
              value={form.secret}
              onChange={set("secret")}
              placeholder={hasSecret ? "•••••••• (salvo)" : "Um segredo só seu"}
              aria-label="Segredo do webhook"
              autoComplete="new-password"
              disabled={!canAdmin}
              className={fieldClass}
            />
          </SettingsRow>
          <div className="flex flex-wrap items-center gap-2 px-4 py-3 max-sm:[&>button]:flex-1">
            {canAdmin ? (
              <>
                <Button onClick={() => void save()} disabled={saving || !dirty}>
                  <BusyContent busy={saving}>Salvar</BusyContent>
                </Button>
                <Button variant="outline" onClick={() => void test()} disabled={testing}>
                  <BusyContent busy={testing}>
                    <span className="inline-flex items-center gap-1.5">
                      <IconBolt size={14} aria-hidden /> Testar webhook
                    </span>
                  </BusyContent>
                </Button>
                <Button
                  variant="danger"
                  className="sm:ml-auto"
                  onClick={() => setConfirmClear(true)}
                  disabled={clearing}
                >
                  <Trash2 size={14} aria-hidden /> Limpar tudo
                </Button>
              </>
            ) : (
              <p className="text-xs text-muted">Só administradores mudam o pixel e o webhook.</p>
            )}
          </div>
        </SettingsGroup>
      )}
      <ConfirmDialog
        title="Apagar pixel e webhook"
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => void clear()}
        confirmLabel="Apagar tudo"
        danger
        pending={clearing}
      >
        <p>
          Isso apaga o pixel da Meta, a tag do Google, a URL e o segredo do webhook desta
          organização. Os cliques param de ser medidos e avisados na hora.
        </p>
      </ConfirmDialog>
    </OrgSection>
  );
}

interface LinkTemplate {
  id: string;
  name: string;
  destination: string;
  title: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  categoryId: string | null;
  createdAt: number;
  updatedAt: number;
}

type TemplateForm = Omit<LinkTemplate, "id" | "createdAt" | "updatedAt">;
const EMPTY_TEMPLATE: TemplateForm = {
  name: "",
  destination: "",
  title: "",
  utmSource: "",
  utmMedium: "",
  utmCampaign: "",
  categoryId: null,
};

function TemplateDialog({
  orgId,
  editing,
  open,
  onClose,
}: {
  orgId: string;
  editing: LinkTemplate | null;
  open: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<TemplateForm>(EMPTY_TEMPLATE);
  const [nameError, setNameError] = useState("");
  const [saving, setSaving] = useState(false);
  const openedFor = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!open) {
      openedFor.current = undefined;
      return;
    }
    const key = editing?.id ?? "novo";
    if (openedFor.current === key) return;
    openedFor.current = key;
    setNameError("");
    setForm(
      editing
        ? {
            name: editing.name,
            destination: editing.destination,
            title: editing.title,
            utmSource: editing.utmSource,
            utmMedium: editing.utmMedium,
            utmCampaign: editing.utmCampaign,
            categoryId: editing.categoryId,
          }
        : EMPTY_TEMPLATE,
    );
  }, [open, editing]);

  const set = (key: keyof TemplateForm) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (key === "name") setNameError("");
  };

  const save = async () => {
    if (!form.name.trim()) {
      setNameError("Dê um nome ao modelo");
      return;
    }
    setSaving(true);
    try {
      const body = {
        name: form.name.trim(),
        destination: form.destination.trim(),
        title: form.title.trim(),
        utmSource: form.utmSource.trim(),
        utmMedium: form.utmMedium.trim(),
        utmCampaign: form.utmCampaign.trim(),
        categoryId: form.categoryId,
      };
      if (editing) await api(`/orgs/${orgId}/templates/${editing.id}`, { method: "PATCH", body });
      else await api(`/orgs/${orgId}/templates`, { method: "POST", body });
      await qc.invalidateQueries({ queryKey: ["org-templates", orgId] });
      toast(editing ? "Modelo salvo" : "Modelo criado");
      onClose();
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={editing ? "Editar modelo" : "Novo modelo de link"}
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Field label="Nome" error={nameError || undefined}>
          <Input
            value={form.name}
            onChange={set("name")}
            placeholder="WhatsApp, Instagram, orçamento…"
            autoFocus
          />
        </Field>
        <Field label="Destino (opcional)">
          <Input
            value={form.destination}
            onChange={set("destination")}
            placeholder="https://…"
            className="font-mono text-[13px]"
          />
        </Field>
        <Field label="Título (opcional)">
          <Input value={form.title} onChange={set("title")} placeholder="Título do link" />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="UTM origem (opcional)">
            <Input value={form.utmSource} onChange={set("utmSource")} placeholder="instagram" />
          </Field>
          <Field label="UTM meio (opcional)">
            <Input value={form.utmMedium} onChange={set("utmMedium")} placeholder="social" />
          </Field>
          <Field label="UTM campanha (opcional)">
            <Input value={form.utmCampaign} onChange={set("utmCampaign")} placeholder="natal" />
          </Field>
        </div>
        <Field label="Categoria">
          <CategorySelect
            orgId={orgId}
            module="modelos"
            value={form.categoryId}
            onChange={(categoryId) => setForm((f) => ({ ...f, categoryId }))}
          />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            <BusyContent busy={saving}>{editing ? "Salvar" : "Criar modelo"}</BusyContent>
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function TemplatesSection({ orgId, canWrite }: { orgId: string; canWrite: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const query = useQuery({
    queryKey: ["org-templates", orgId],
    queryFn: () => api<LinkTemplate[]>(`/orgs/${orgId}/templates`),
    enabled: !!orgId,
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LinkTemplate | null>(null);
  const [deleting, setDeleting] = useState<LinkTemplate | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const sorted = [...(query.data ?? [])].sort((a, b) => b.updatedAt - a.updatedAt);
  const paged = usePaged(sorted, 10);

  const remove = async () => {
    if (!deleting) return;
    setDeletePending(true);
    try {
      await api(`/orgs/${orgId}/templates/${deleting.id}`, { method: "DELETE" });
      await qc.invalidateQueries({ queryKey: ["org-templates", orgId] });
      toast("Modelo apagado");
      setDeleting(null);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setDeletePending(false);
    }
  };

  return (
    <OrgSection
      icon={IconTemplate}
      title="Modelos de link"
      help="Destino, título e UTM prontos para reusar ao criar links, sem digitar tudo de novo."
      action={
        canWrite ? (
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus size={14} aria-hidden /> Novo modelo
          </Button>
        ) : undefined
      }
    >
      {query.isPending ? (
        <SectionLoading label="Carregando modelos" />
      ) : query.isError ? (
        <LoadError
          title="Não deu para carregar os modelos"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : sorted.length === 0 ? (
        <div className="rounded-xl bg-surface px-4 py-6 text-center smooth-shadow-ring-xs">
          <p className="text-sm font-medium">Nenhum modelo ainda</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
            Crie um modelo para o WhatsApp, o Instagram ou o orçamento e reuse em cada link novo.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl bg-surface smooth-shadow-ring-xs">
          <ul className="[&>*+*]:shadow-[inset_0_1px_0_var(--border)]">
            {paged.slice.map((t) => {
              const utm = [t.utmSource, t.utmMedium, t.utmCampaign].filter(Boolean).join(" · ");
              return (
                <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{t.name}</p>
                    <p className="truncate font-mono text-xs text-muted">
                      {t.destination || t.title || "Sem destino"}
                    </p>
                    {utm && <p className="truncate text-xs text-muted">UTM: {utm}</p>}
                  </div>
                  {canWrite && (
                    <>
                      <IconButton
                        label={`Editar modelo ${t.name}`}
                        onClick={() => {
                          setEditing(t);
                          setDialogOpen(true);
                        }}
                      >
                        <Pencil size={15} aria-hidden />
                      </IconButton>
                      <IconButton
                        label={`Apagar modelo ${t.name}`}
                        danger
                        onClick={() => setDeleting(t)}
                      >
                        <Trash2 size={15} aria-hidden />
                      </IconButton>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          <ListPager
            page={paged.page}
            pageSize={paged.pageSize}
            rows={paged.slice.length}
            total={paged.total}
            onPage={paged.setPage}
          />
        </div>
      )}
      <TemplateDialog
        orgId={orgId}
        editing={editing}
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
      />
      <ConfirmDialog
        title="Apagar modelo"
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => void remove()}
        confirmLabel="Apagar modelo"
        danger
        pending={deletePending}
      >
        <p>
          Apagar o modelo <span className="font-bold text-accent">{deleting?.name}</span>? Os links
          já criados não mudam.
        </p>
      </ConfirmDialog>
    </OrgSection>
  );
}

interface OrgHistoryRow {
  id: string;
  actorEmail: string | null;
  actorName: string | null;
  action: string;
  targetType: string;
  targetId: string;
  detail: string | null;
  createdAt: number;
}

const HISTORY_ACTIONS = [
  { id: "", label: "Todas as ações" },
  { id: "link.create", label: "Link criado" },
  { id: "link.update", label: "Link editado" },
  { id: "link.delete", label: "Link apagado" },
  { id: "invite.create", label: "Convite enviado" },
  { id: "invite.revoke", label: "Convite cancelado" },
  { id: "user.login", label: "Entrada na conta" },
  { id: "bio.save", label: "Página link-na-bio salva" },
  { id: "bio.delete", label: "Página link-na-bio apagada" },
  { id: "template.save", label: "Modelo salvo" },
  { id: "template.delete", label: "Modelo apagado" },
  { id: "tracking.update", label: "Pixel e webhook alterados" },
] as const;

const HISTORY_LABELS: Record<string, string> = Object.fromEntries(
  HISTORY_ACTIONS.filter((a) => a.id).map((a) => [a.id, a.label]),
);

const HISTORY_WHEN = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

const historyDetailSchema = v.record(
  v.string(),
  v.union([v.string(), v.number(), v.boolean(), v.null()]),
);

function historyDetail(raw: string | null): string {
  if (!raw) return "";
  try {
    const parsed = v.safeParse(historyDetailSchema, JSON.parse(raw));
    if (!parsed.success) return raw;
    const pick = (key: string) => {
      const value: JsonValue | undefined = parsed.output[key];
      return value === undefined || value === null ? "" : String(value);
    };
    const slug = pick("slug");
    const parts = [
      slug ? `/${slug}` : "",
      pick("name"),
      pick("title"),
      pick("email"),
      pick("destination"),
      pick("detail"),
    ].filter(Boolean);
    return parts.join(" · ");
  } catch {
    return raw;
  }
}

const HISTORY_PAGE_SIZE = 20;

function HistorySection({ orgId }: { orgId: string }) {
  const [action, setAction] = useState("");
  const [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: ["org-history", orgId, action, page],
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(HISTORY_PAGE_SIZE),
      });
      if (action) params.set("action", action);
      return api<OrgHistoryRow[]>(`/orgs/${orgId}/history?${params.toString()}`);
    },
    enabled: !!orgId,
    placeholderData: keepPreviousData,
  });
  const rows = query.data ?? [];

  return (
    <OrgSection
      icon={IconHistory}
      title="Histórico"
      help="Quem fez o quê nesta organização, do mais novo para o mais antigo. Nada aqui é editado."
      action={
        <Select
          aria-label="Filtrar histórico por ação"
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(0);
          }}
          wrapperClass="w-52 max-w-[60vw]"
        >
          {HISTORY_ACTIONS.map((a) => (
            <option key={a.id || "todas"} value={a.id}>
              {a.label}
            </option>
          ))}
        </Select>
      }
    >
      {query.isPending ? (
        <SectionLoading label="Carregando histórico" />
      ) : query.isError ? (
        <LoadError
          title="Não deu para carregar o histórico"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : rows.length === 0 ? (
        <div className="rounded-xl bg-surface px-4 py-6 text-center smooth-shadow-ring-xs">
          <p className="text-sm text-muted">
            {page > 0
              ? "Nada mais por aqui."
              : action
                ? "Nada registrado com essa ação."
                : "Nada registrado ainda."}
          </p>
          {page > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Voltar
            </Button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl bg-surface smooth-shadow-ring-xs">
          <ul className="[&>*+*]:shadow-[inset_0_1px_0_var(--border)]">
            {rows.map((row) => {
              const detail = historyDetail(row.detail);
              const who = row.actorName || row.actorEmail || "Sistema";
              return (
                <li
                  key={row.id}
                  className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 px-4 py-3"
                >
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="truncate text-sm font-medium">
                      {lookup(HISTORY_LABELS, row.action) ?? row.action}
                      {detail && <span className="font-normal text-muted"> · {detail}</span>}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {who}
                      {row.actorName && row.actorEmail ? ` · ${row.actorEmail}` : ""}
                    </p>
                  </div>
                  <time className="tnum shrink-0 text-xs text-muted">
                    {HISTORY_WHEN.format(row.createdAt)}
                  </time>
                </li>
              );
            })}
          </ul>
          <CursorPager
            page={page}
            pageSize={HISTORY_PAGE_SIZE}
            rows={rows.length}
            hasNext={rows.length === HISTORY_PAGE_SIZE}
            onBack={() => setPage((p) => Math.max(0, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </div>
      )}
    </OrgSection>
  );
}

export function preload(qc: QueryClient, orgId: string, { org, user }: PageContext) {
  return settle([
    preloadOrgDomains(qc, org, user),
    isOrgOwner(user.user.isAdmin, org.role)
      ? qc.ensureQueryData(linkQuotaUsageQuery(orgId))
      : undefined,
  ]);
}

export function OrganizationPage() {
  const { org } = useCurrentOrg();
  const orgId = org?.id ?? "";
  const currentUser = useCurrentUser();
  const isOwner = isOrgOwner(!!currentUser.data?.user.isAdmin, org?.role);

  const { register, rename, currentName, isSubmitting, clearName } = useOrgRenameForm(org);
  const deleteOrgFlow = useDeleteOrgFlow(orgId, clearName);

  // Ownership is authoritative only after the fresh user response.
  if (currentUser.isLoading) return <OrganizationSkeleton />;
  if (!org) return <NoOrgState />;

  return (
    <div className="w-full">
      <PageHeader title="Organização" help="Nome, endereço e quem é dono desta organização." />
      <div className="flex flex-col gap-8">
        <OrgRows
          orgId={orgId}
          isOwner={isOwner}
          canAdmin={canAdminOrg(currentUser.data?.user.isAdmin, org.role, org.locked)}
          register={register}
          rename={rename}
          currentName={currentName}
          isSubmitting={isSubmitting}
        />
        {/* Keyed by plan too: a style saved after checkout lands with the plan change, and the card restarts from what is saved. */}
        <QrDefaultsCard key={`${org.id}:${org.plan}:${org.qrStyle}:${org.qrColor}:${org.qrLogo}`} />
        <CategoriesManager
          orgId={orgId}
          canWrite={
            canWriteOrg(org.role, org.locked) ||
            canAdminOrg(currentUser.data?.user.isAdmin, org.role, org.locked)
          }
        />
        <TrackingSection
          orgId={orgId}
          canAdmin={canAdminOrg(currentUser.data?.user.isAdmin, org.role, org.locked)}
        />
        <TemplatesSection
          orgId={orgId}
          canWrite={
            canWriteOrg(org.role, org.locked) ||
            canAdminOrg(currentUser.data?.user.isAdmin, org.role, org.locked)
          }
        />
        <HistorySection orgId={orgId} />
        {isOwner && <DeleteOrgGroup orgId={orgId} onDelete={() => deleteOrgFlow.setOpen(true)} />}
      </div>

      <DeleteOrgDialog org={org} flow={deleteOrgFlow} />
    </div>
  );
}
