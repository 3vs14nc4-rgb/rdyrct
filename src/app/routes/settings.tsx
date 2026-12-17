import { useState, useEffect, useRef } from "react";
import { formatDate } from "@/shared/format";
import { IconMoon, IconSun } from "@tabler/icons-react";
import { settle } from "../lib/route-preload";
import { dataUrlOf } from "@/app/lib/data-url";
import { errorMessage } from "@/app/lib/error-message";
import { useForm } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCurrentUser } from "../lib/hooks";
import { linkedAccountsQuery, otherSessionsQuery } from "../lib/account-security";
import {
  MARKETING_LIST_LABELS,
  MARKETING_LISTS,
  type MarketingList,
  type User,
  type UserOrg,
} from "@/shared/types";
import { AvatarInput } from "../components/avatar-input";
import { uploadUserAvatar, deleteUserAvatar } from "../lib/api";
import { authClient } from "../lib/auth-client";
import { Button } from "../ui/button";
import { Input } from "../ui/field";
import { Segmented } from "../ui/segmented";
import { Switch } from "../ui/switch";
import { useSetMarketing } from "../lib/marketing";
import { SigningInGroup } from "../components/signing-in-group";
import { Helptip, PageHeader } from "../ui/misc";
import { SettingsGroup, SettingsRow } from "../ui/settings-rows";
import { BusyContent } from "../ui/spinner";
import { useToast } from "../ui/toast";
import { ConfirmDialog } from "../ui/confirm-dialog";
import { SettingsSkeleton } from "../components/skeletons";
import { accountNameSchema } from "../lib/schemas";
import { useTheme } from "../lib/theme";
import { APP_NAME, APP_VERSION, CHANGELOG } from "@/shared/version";
import posthog from "../lib/posthog";

type AccountNameForm = { name: string };

/** `url` is a data URL: the CSP's img-src allows `data:` but not `blob:`. */
function usePendingPicture() {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [remove, setRemove] = useState(false);
  const [url, setUrl] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (!blob) {
      setUrl(undefined);
      return;
    }
    let live = true;
    const reader = new FileReader();
    reader.onload = () => live && setUrl(dataUrlOf(reader));
    reader.readAsDataURL(blob);
    return () => {
      live = false;
    };
  }, [blob]);

  return {
    blob,
    remove,
    url,
    dirty: Boolean(blob) || remove,
    pick: (b: Blob) => {
      setRemove(false);
      setBlob(b);
    },
    clear: () => {
      setBlob(null);
      setRemove(true);
    },
    reset: () => {
      setBlob(null);
      setRemove(false);
    },
  };
}

type SaveOutcome = "name" | "picture-set" | "picture-clear";

async function persistAccount(
  user: User | undefined,
  name: string,
  pic: { blob: Blob | null; remove: boolean },
): Promise<SaveOutcome> {
  if (name !== (user?.name ?? "")) {
    const { error } = await authClient.updateUser({ name });
    if (error) throw new Error(error.message ?? "Não foi possível salvar seu nome");
  }
  if (pic.blob) {
    await uploadUserAvatar(pic.blob);
    return "picture-set";
  }
  if (pic.remove) {
    await deleteUserAvatar();
    return "picture-clear";
  }
  return "name";
}

const SAVE_TOAST = {
  name: "Nome salvo",
  "picture-set": "Foto atualizada",
  "picture-clear": "Foto removida",
} satisfies Record<SaveOutcome, string>;

function useAccountForm(user: User | undefined) {
  const qc = useQueryClient();
  const toast = useToast();
  const form = useForm<AccountNameForm>({
    resolver: valibotResolver(accountNameSchema),
    defaultValues: { name: "" },
  });
  const synced = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (user?.name === undefined || synced.current === user.name) return;
    synced.current = user.name;
    form.reset({ name: user.name });
  }, [user?.name, form]);

  const pic = usePendingPicture();
  const currentName = form.watch("name") ?? "";
  const nameChanged = currentName.trim().length > 0 && currentName.trim() !== (user?.name ?? "");

  const save = form.handleSubmit(
    async (data) => {
      try {
        const outcome = await persistAccount(user, data.name.trim(), pic);
        await qc.invalidateQueries({ queryKey: ["user"] });
        posthog.capture("account_updated");
        toast(SAVE_TOAST[outcome]);
        pic.reset();
      } catch (e) {
        toast(errorMessage(e), "error");
      }
    },
    (errors) => toast(errors.name?.message ?? "Digite seu nome", "error"),
  );

  return {
    register: form.register,
    currentName,
    pic,
    save,
    isSubmitting: form.formState.isSubmitting,
    dirty: nameChanged || pic.dirty,
  };
}

const THEMES = [
  { id: "light", label: "Claro", icon: IconSun },
  { id: "dark", label: "Escuro", icon: IconMoon },
] as const;

function AccountGroup({ user }: { user: User | undefined }) {
  const [theme, toggleTheme] = useTheme();
  const { register, currentName, pic, save, isSubmitting, dirty } = useAccountForm(user);

  return (
    <SettingsGroup title="Conta">
      <SettingsRow label="Nome">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          className="flex w-full items-center gap-2 sm:w-auto"
        >
          {user && (
            <AvatarInput
              size={32}
              user={{ ...user, name: currentName.trim() || user.name }}
              pendingUrl={pic.url}
              pendingRemove={pic.remove}
              onPick={pic.pick}
              onRemove={pic.clear}
            />
          )}
          <Input
            {...register("name")}
            aria-label="Seu nome"
            autoComplete="name"
            className="min-w-0 flex-1 sm:w-56 sm:flex-none"
          />
          <Button type="submit" disabled={!dirty || isSubmitting}>
            <BusyContent busy={isSubmitting}>Salvar</BusyContent>
          </Button>
        </form>
      </SettingsRow>
      <SettingsRow label="E-mail">
        <span className="font-mono text-[13px] [overflow-wrap:anywhere]">{user?.email}</span>
      </SettingsRow>
      <SettingsRow label="Tema">
        <Segmented
          label="Tema"
          items={THEMES}
          value={theme === "dark" ? "dark" : "light"}
          onChange={(next) => next !== theme && toggleTheme()}
        />
      </SettingsRow>
    </SettingsGroup>
  );
}

const LIST_ROWS = {
  news: {
    hint: "Novidades e dicas, de vez em quando.",
    on: "Novidades do produto ligadas",
    off: "Novidades do produto desligadas",
  },
  offers: { hint: "Ofertas nos planos pagos.", on: "Ofertas ligadas", off: "Ofertas desligadas" },
} satisfies Record<MarketingList, { hint: string; on: string; off: string }>;

function ListRow({ list, user }: { list: MarketingList; user: User | undefined }) {
  const toast = useToast();
  const set = useSetMarketing();
  const row = LIST_ROWS[list];
  const label = MARKETING_LIST_LABELS[list];
  const optedIn = set.isPending ? Boolean(set.variables?.[list]) : Boolean(user?.marketing[list]);
  const change = (on: boolean) =>
    set.mutate(
      { source: "settings", [list]: on },
      {
        onSuccess: () => toast(on ? row.on : row.off),
        onError: (error) => toast(errorMessage(error), "error"),
      },
    );
  return (
    <SettingsRow label={label} hint={row.hint}>
      {/* Off and unanswerable until /user answers: a failed load is not a no. */}
      <Switch label={label} checked={optedIn} onCheckedChange={change} disabled={!user} />
    </SettingsRow>
  );
}

/** Waits for the server's answer: the cached user is a page load old. */
function EmailGroup({ user }: { user: User | undefined }) {
  return (
    <SettingsGroup title="Novidades">
      {MARKETING_LISTS.map((list) => (
        <ListRow key={list} list={list} user={user} />
      ))}
    </SettingsGroup>
  );
}

function useDeleteAccountFlow() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  const deleteAccount = async () => {
    setPending(true);
    try {
      const { error } = await authClient.deleteUser({ callbackURL: "/" });
      if (error) {
        toast(error.message ?? "Falha ao apagar a conta", "error");
        return;
      }
      posthog.capture("account_deleted");
      window.location.assign("/");
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setPending(false);
    }
  };

  return { open, setOpen, pending, deleteAccount };
}

function deleteAccountHint(owned: UserOrg[]): string {
  if (owned.length === 0) return "Organizações das quais você só é membro ficam intactas.";
  if (owned.length === 1) return `Também apaga ${owned[0].name}, da qual você é dono.`;
  if (owned.length === 2)
    return `Também apaga ${owned[0].name} e ${owned[1].name}, das quais você é dono.`;
  return `Também apaga as ${owned.length} organizações das quais você é dono.`;
}

function DeleteAccountGroup({
  disabled,
  owned,
  onDelete,
}: {
  disabled: boolean;
  owned: UserOrg[];
  onDelete: () => void;
}) {
  return (
    <SettingsGroup danger>
      <SettingsRow label="Apagar conta" hint={deleteAccountHint(owned)}>
        <Button variant="danger" onClick={onDelete} disabled={disabled} aria-label="Apagar conta">
          Apagar
        </Button>
      </SettingsRow>
    </SettingsGroup>
  );
}

/** An org has no plan of its own, so one kept without its owner would have nobody to bill or delete it (#119). */
function DeleteAccountWarning({ orgs }: { orgs: UserOrg[] }) {
  if (orgs.length === 0)
    return <p className="text-sm">Isso apaga permanentemente sua conta. Não pode ser desfeito.</p>;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        Isso apaga permanentemente sua conta e{" "}
        {orgs.length === 1
          ? "a organização da qual você é dono"
          : `as ${orgs.length} organizações das quais você é dono`}
        :
      </p>
      <ul className="flex flex-col gap-1 rounded-xl bg-surface-2 px-4 py-3">
        {orgs.map((org) => (
          <li key={org.id} className="text-sm font-semibold text-text">
            {org.name}
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">
        Todos os links, domínios personalizados e todo o histórico de cliques vão junto, para todo
        mundo nelas. Os links curtos param de funcionar imediatamente. Nada disso pode ser
        recuperado.
      </p>
    </div>
  );
}

export function preloadAccount(qc: QueryClient) {
  return settle([qc.ensureQueryData(linkedAccountsQuery), qc.ensureQueryData(otherSessionsQuery)]);
}

export const preload = () => Promise.resolve();

export function SettingsPage() {
  const currentUser = useCurrentUser();
  const deleteAccountFlow = useDeleteAccountFlow();
  const ownedOrgs = (currentUser.data?.orgs ?? []).filter((o) => o.role === "owner");
  // The shell cache is chrome, never permission to submit a destructive action.
  const accountDeleteDisabled = currentUser.isLoading || !currentUser.data;

  if (currentUser.isLoading) return <SettingsSkeleton />;

  return (
    <div className="w-full">
      <PageHeader title="Ajustes" help="Sua conta, tema, senha e a versão do EliLink em Sobre." />
      <div className="flex flex-col gap-8">
        <AccountGroup user={currentUser.data?.user} />
        <SigningInGroup />
        {currentUser.data?.user.marketingOffered && <EmailGroup user={currentUser.data.user} />}
        <SettingsGroup title="Sobre">
          <SettingsRow label={`${APP_NAME} ${APP_VERSION}`} hint="Versão instalada">
            <span className="tnum text-sm text-muted">v{APP_VERSION}</span>
          </SettingsRow>
          <SettingsRow label="Design system" hint="Tokens e componentes únicos">
            <Helptip
              label="Ajuda: design system"
              text="Cores, espaços, raios, sombras e fontes vêm de tokens únicos; botão, card, campo, selo e tabela são componentes únicos. Título, rótulo e botão ficam em 1 linha, com ícone em toda ação e formatação PT-BR centralizada."
            />
          </SettingsRow>
          {CHANGELOG.map((entry) => (
            <div key={entry.version} className="px-4 py-3">
              <p className="flex items-baseline justify-between gap-3">
                <span className="truncate text-sm font-medium whitespace-nowrap">
                  Novidades {entry.version}
                </span>
                <span className="tnum shrink-0 text-sm whitespace-nowrap text-muted">
                  {formatDate(entry.date)}
                </span>
              </p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm text-muted">
                {entry.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>
          ))}
        </SettingsGroup>
        <DeleteAccountGroup
          disabled={accountDeleteDisabled}
          owned={ownedOrgs}
          onDelete={() => deleteAccountFlow.setOpen(true)}
        />
      </div>

      <ConfirmDialog
        title="Apagar conta"
        open={deleteAccountFlow.open}
        onClose={() => deleteAccountFlow.setOpen(false)}
        onConfirm={deleteAccountFlow.deleteAccount}
        confirmLabel="Apagar conta"
        danger
        pending={deleteAccountFlow.pending}
        confirmDisabled={accountDeleteDisabled}
      >
        <DeleteAccountWarning orgs={ownedOrgs} />
      </ConfirmDialog>
    </div>
  );
}
