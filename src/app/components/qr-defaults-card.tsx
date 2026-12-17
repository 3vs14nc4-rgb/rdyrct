import { useState, type ReactNode } from "react";
import { errorMessage } from "@/app/lib/error-message";
import { useQueryClient } from "@tanstack/react-query";
import { useCurrentUser, useLinkHost } from "../lib/hooks";
import { useCurrentOrg } from "../lib/current-org";
import { api, shortUrl } from "../lib/api";
import { Button } from "../ui/button";
import { SettingsGroup } from "../ui/settings-rows";
import { PlanPickerDialog, useOwnerLabel } from "./plan-upsell";
import {
  keepPendingQrStyle,
  readPendingQrStyle,
  useSavePendingQrStyle,
} from "../lib/pending-qr-style";
import { BusyContent } from "../ui/spinner";
import { useToast } from "../ui/toast";
import { QRPreview } from "./qr";
import { QrContrastNote, QrEditorRows } from "./qr-pickers";
import {
  applyQrPatch,
  hasAnyQrValue,
  qrLookOf as lookOf,
  qrPreviewProps,
  type QrPatch,
  type QrValues,
} from "../lib/qr-look";
import { orgQrFrom } from "../lib/org-qr";
import { canAdminOrg } from "../lib/org-limits";
import posthog from "../lib/posthog";

type Org = NonNullable<ReturnType<typeof useCurrentOrg>["org"]>;

const EMPTY: QrValues = {
  qrStyle: "",
  qrColor: "",
  qrLogo: "",
  qrCorner: "",
  qrBg: "",
  qrEyeColor: "",
  qrLogoSize: "",
};

function initialQrValues(org?: Org): QrValues {
  const qr = orgQrFrom(org);
  return {
    qrStyle: qr.style,
    qrColor: qr.color,
    qrLogo: qr.logo,
    qrCorner: qr.corner,
    qrBg: qr.bg,
    qrEyeColor: qr.eyeColor,
    qrLogoSize: qr.logoSize?.toString() ?? "",
  };
}

const same = (a: QrValues, b: QrValues) =>
  // SAFETY: both are QrValues, so they share one fixed set of keys.
  (Object.keys(a) as (keyof QrValues)[]).every((k) => a[k] === b[k]);

function useQrDefaultsForm(orgId: string, org: Org, tried: QrValues | null = null) {
  const qc = useQueryClient();
  const toast = useToast();
  const [saved, setSaved] = useState<QrValues>(() => initialQrValues(org));
  const [values, setValues] = useState<QrValues>(() => tried ?? saved);
  const [savingQr, setSavingQr] = useState(false);

  const apply = (p: QrPatch) => setValues((v) => applyQrPatch(v, p));

  const save = async () => {
    setSavingQr(true);
    try {
      await api(`/orgs/${orgId}`, {
        method: "PATCH",
        body: {
          qrLogo: values.qrLogo,
          qrStyle: values.qrStyle,
          qrColor: values.qrColor,
          qrCorner: values.qrCorner,
          qrBg: values.qrBg,
          qrEyeColor: values.qrEyeColor,
          qrLogoSize: values.qrLogoSize === "" ? null : Number(values.qrLogoSize),
        },
      });
      setSaved(values);
      await qc.invalidateQueries({ queryKey: ["user"] });
      posthog.capture("qr_defaults_saved");
      toast("Padrões do QR salvos");
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setSavingQr(false);
    }
  };

  return {
    values,
    apply,
    reset: () => setValues(EMPTY),
    revert: () => setValues(saved),
    dirty: !same(values, saved),
    savingQr,
    save,
  };
}

function QrDefaultsEditor({
  form,
  canEdit,
  localLogo,
  caption,
  children,
}: {
  form: ReturnType<typeof useQrDefaultsForm>;
  canEdit: boolean;
  localLogo?: boolean;
  caption?: string;
  children?: ReactNode;
}) {
  const [logoName, setLogoName] = useState<string | undefined>();
  return (
    <div className="grid overflow-hidden rounded-t-xl last:rounded-b-xl sm:grid-cols-[minmax(0,1fr)_220px]">
      <div className="min-w-0 px-4 py-1 max-sm:order-last">
        <QrEditorRows
          look={lookOf(form.values)}
          disabled={!canEdit}
          localLogo={localLogo}
          logoName={logoName ?? "Seu logo"}
          onChange={(patch, fileName) => {
            if (fileName) setLogoName(fileName);
            if (patch.qrLogo === "") setLogoName(undefined);
            form.apply(patch);
          }}
        />
      </div>
      <aside className="flex flex-col items-center gap-3 bg-bg p-4 max-sm:shadow-[inset_0_-1px_0_color-mix(in_oklab,var(--text)_8%,transparent)] sm:shadow-[inset_1px_0_0_color-mix(in_oklab,var(--text)_8%,transparent)]">
        <QrDefaultsPreview values={form.values} />
        {caption && (
          <p aria-live="polite" className="text-center text-xs text-muted">
            {caption}
          </p>
        )}
        {children}
      </aside>
    </div>
  );
}

function QrDefaultsPreview({ values }: { values: QrValues }) {
  const linkHost = useLinkHost();
  return (
    <div className="rounded-[14px] bg-white p-2.5 smooth-shadow-ring-sm [&_[role=img]]:rounded-none [&_[role=img]]:border-0">
      <QRPreview
        url={shortUrl("previa", undefined, linkHost)}
        {...qrPreviewProps(values)}
        size={150}
      />
    </div>
  );
}

function QrDefaultsActions({
  form,
  canEdit,
  isAdmin,
}: {
  form: ReturnType<typeof useQrDefaultsForm>;
  canEdit: boolean;
  isAdmin: boolean;
}) {
  return (
    <>
      <QrContrastNote look={lookOf(form.values)} short />
      {canEdit ? (
        <div className="mt-auto flex w-full items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={form.reset}
            disabled={!hasAnyQrValue(form.values)}
            className="cursor-pointer text-xs text-muted underline decoration-from-font underline-offset-2 disabled:cursor-default disabled:no-underline disabled:opacity-50 enabled:[@media(hover:hover)]:hover:text-text"
          >
            Redefinir
          </button>
          <Button size="sm" onClick={form.save} disabled={!form.dirty || form.savingQr}>
            <BusyContent busy={form.savingQr}>Salvar</BusyContent>
          </Button>
        </div>
      ) : isAdmin ? null : (
        <p className="mt-auto text-center text-xs text-pretty text-muted">
          Só o dono e os admins podem mudar isso.
        </p>
      )}
    </>
  );
}

const QR_HINT = "Todo código QR novo começa assim. Qualquer link pode mudar isso.";

/** "Kept": an org that set defaults on a paid plan and went to Free (#162). They still
 * apply, so it is told that rather than offered what it already has. */
function tryRowCopy({
  kept,
  dirty,
  isOwner,
  owner,
}: {
  kept: boolean;
  dirty: boolean;
  isOwner: boolean;
  owner: string;
}) {
  const title = kept && !dirty ? "Isso ainda vale para todo código QR novo" : QR_TRY_TITLE;
  if (!isOwner) {
    const who = owner.charAt(0).toUpperCase() + owner.slice(1);
    return {
      title,
      line:
        kept && !dirty
          ? `Mudar isso exige um plano pago. ${who} pode fazer upgrade.`
          : `${who} pode salvar isso com um plano pago.`,
    };
  }
  if (dirty) return { title, line: "Ainda não salvo. Faça upgrade e fica guardado." };
  return {
    title,
    line: kept
      ? "Mudar isso exige um plano pago."
      : "Experimente qualquer estilo acima. Um plano pago salva.",
  };
}

const QR_TRY_TITLE = "Todo código QR novo começa assim";

const PICKER_SAVE = {
  title: "Salvar este estilo de QR",
  why: "Escolha um plano. Seu estilo é salvo quando você pagar.",
};
const PICKER_TRY = {
  title: "Estilos de QR vêm com um plano pago",
  why: "Seu logo, cores e pontos em todo código QR novo.",
};

function TryQrDefaults({
  form,
  orgId,
  kept,
  isOwner,
}: {
  form: ReturnType<typeof useQrDefaultsForm>;
  orgId: string;
  kept: boolean;
  isOwner: boolean;
}) {
  const [picker, setPicker] = useState(false);
  const owner = useOwnerLabel(orgId);
  const { dirty } = form;
  const copy = tryRowCopy({ kept, dirty, isOwner, owner });
  return (
    <>
      <SettingsGroup
        title="Padrões do código QR"
        action={<span className="text-xs text-muted">Salvar vem com um plano pago</span>}
      >
        <QrDefaultsEditor
          form={form}
          canEdit
          localLogo
          caption={dirty ? "Pré-visualização, não salva" : "Pré-visualização"}
        >
          <QrContrastNote look={lookOf(form.values)} short />
        </QrDefaultsEditor>
        <div
          data-testid="qr-save-row"
          className="flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3"
        >
          <div key={`${dirty}`} className="swap-in min-w-0 flex-1 basis-64" aria-live="polite">
            <p className="text-sm font-medium">{copy.title}</p>
            <p className="mt-0.5 text-xs text-pretty text-muted">{copy.line}</p>
          </div>
          {isOwner && (
            <div key={`${dirty}-actions`} className="swap-in flex gap-2 max-sm:w-full">
              {dirty ? (
                <>
                  <Button variant="ghost" onClick={form.revert} className="max-sm:flex-1">
                    Redefinir
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => setPicker(true)}
                    className="max-sm:flex-1"
                  >
                    Faça upgrade para salvar
                  </Button>
                </>
              ) : (
                <Button variant="outline" onClick={() => setPicker(true)} className="max-sm:flex-1">
                  Ver planos
                </Button>
              )}
            </div>
          )}
        </div>
      </SettingsGroup>
      {isOwner && (
        <PlanPickerDialog
          open={picker}
          onClose={() => setPicker(false)}
          {...(dirty ? PICKER_SAVE : PICKER_TRY)}
          reason="qr"
          onCheckout={() => {
            if (dirty) keepPendingQrStyle({ orgId, values: form.values });
          }}
        />
      )}
    </>
  );
}

export function QrDefaultsCard() {
  const { org } = useCurrentOrg();
  const orgId = org?.id ?? "";
  const currentUser = useCurrentUser();
  const isPlatformAdmin = currentUser.data?.user.isAdmin;
  const isAdmin = canAdminOrg(isPlatformAdmin, org?.role, org?.locked);
  const hasQrCustom = org ? org.limits.qrCustom : false;
  useSavePendingQrStyle();

  // SAFETY: Organization renders this card only once the current org has
  // loaded, so `org` is set here.
  const form = useQrDefaultsForm(orgId, org!, hasQrCustom ? null : readPendingQrStyle(orgId));

  if (!hasQrCustom)
    return (
      <TryQrDefaults
        form={form}
        orgId={orgId}
        // Defaults set earlier keep applying on a plan that no longer allows new ones (#162).
        kept={hasAnyQrValue(initialQrValues(org))}
        isOwner={org?.role === "owner"}
      />
    );

  const canEdit = isAdmin;
  return (
    <SettingsGroup title="Padrões do código QR" hint={QR_HINT}>
      <QrDefaultsEditor form={form} canEdit={canEdit}>
        <QrDefaultsActions form={form} canEdit={canEdit} isAdmin={isAdmin} />
      </QrDefaultsEditor>
    </SettingsGroup>
  );
}
