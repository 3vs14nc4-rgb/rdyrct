import { useState, useMemo, type ReactNode } from "react";
import { formatInt } from "@/shared/format";
import { INVITABLE_ROLES, type InvitableRole } from "@/shared/types";
import { oneOf } from "@/shared/lookup";
import { useCurrentOrg } from "../lib/current-org";
import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { IconUsers } from "@tabler/icons-react";
import { Check, ChevronsUpDown, Copy, Link, Plus, Trash2 } from "@/app/ui/icons";
import {
  invitesQuery,
  membersQuery,
  refreshOverLimit,
  useCurrentUser,
  useMembers,
  useInvites,
} from "../lib/hooks";
import { settle, type PageContext } from "../lib/route-preload";
import { api } from "../lib/api";
import {
  type InviteDTO,
  type InvitesCreated,
  type MemberDTO,
  type CurrentUser,
  type OrgRole,
  type Sort,
  type UserOrg,
} from "@/shared/types";
import { IconButton } from "../ui/button";
import { Menu, MenuItem, MenuNote, MenuSeparator } from "../ui/menu";
import { RemoveMemberDialog } from "../components/member-dialogs";
import { InvitePeopleDialog, type EmailInvites } from "../components/invite-people-dialog";
import { ROLE_OPTIONS } from "../lib/members-data";
import { SplitButton } from "../components/split-button";
import { UserAvatar } from "../components/user-avatar";
import { Table, Th, Td, PageHeader, LoadError } from "../ui/misc";
import { ListPager, usePaged } from "../ui/pagination";
import { HrefLink } from "../lib/router-search";
import { TableSkeleton } from "../ui/skeleton";
import { MembersSkeleton } from "../components/skeletons";
import { useToast } from "../ui/toast";
import { NoOrgState } from "../components/no-org";
import { copyToClipboard } from "../lib/clipboard";
import { SortTh } from "../ui/sort-th";
import { sortRows } from "../lib/sort";
import { withErrorToast } from "../lib/mutation-toast";
import { shortDate } from "../lib/dates";
import { ROLE_LABEL, expiresLabel, lastActiveLabel, type InviteRowData } from "../lib/members-data";
import posthog from "../lib/posthog";
import { OverflowTip } from "@/app/ui/overflow-tip";
import { CategoryBadge, CategorySelect, useCategories } from "../components/categories";
import { Select } from "../ui/field";

const inviteUrl = (token: string) => `${window.location.origin}/invite/${token}`;

const TIER_LABEL = {
  free: "Free",
  hobby: "Hobby",
  pro: "Pro",
  enterprise: "Enterprise",
  unlimited: "Ilimitado",
} satisfies Record<UserOrg["tier"], string>;

function useMemberManagement(orgId: string, canManage: boolean) {
  const qc = useQueryClient();
  const toast = useToast();
  const members = useMembers(orgId);
  const invites = useInvites(orgId, canManage);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [removing, setRemoving] = useState<{ userId: string; name: string } | null>(null);
  const [sort, setSort] = useState<Sort>({ key: "createdAt", dir: 1 });

  const invalidateMembers = () => qc.invalidateQueries({ queryKey: ["members", orgId] });
  const invalidateInvites = () => qc.invalidateQueries({ queryKey: ["invites", orgId] });

  const setRole = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: string }) =>
      api(`/orgs/${orgId}/members/${userId}`, { method: "PATCH", body: { role } }),
    onSuccess: invalidateMembers,
    onError: withErrorToast(toast),
  });

  const setMemberCategory = useMutation({
    mutationFn: ({ userId, categoryId }: { userId: string; categoryId: string | null }) =>
      api(`/orgs/${orgId}/members/${userId}`, { method: "PATCH", body: { categoryId } }),
    onSuccess: invalidateMembers,
    onError: withErrorToast(toast),
  });
  const setInviteCategory = useMutation({
    mutationFn: ({ token, categoryId }: { token: string; categoryId: string | null }) =>
      api(`/orgs/${orgId}/invites/${token}`, { method: "PATCH", body: { categoryId } }),
    onSuccess: invalidateInvites,
    onError: withErrorToast(toast),
  });
  const removeMember = useMutation({
    mutationFn: (userId: string) => api(`/orgs/${orgId}/members/${userId}`, { method: "DELETE" }),
    onSuccess: () => {
      void invalidateMembers();
      refreshOverLimit(qc, orgId);
    },
    onError: withErrorToast(toast),
  });

  const copyInvite = (text: string) =>
    copyToClipboard(text, toast, {
      success: "Link de convite copiado",
      error: "Não foi possível copiar o link de convite",
    });

  const createInvite = useMutation({
    mutationFn: (role: InvitableRole) =>
      api<{ invites: InviteDTO[] }>(`/orgs/${orgId}/invites`, {
        method: "POST",
        body: { role },
      }),
    onSuccess: ({ invites }, role) => {
      posthog.capture("member_invited", { invite_type: "link", role });
      void invalidateInvites();
      const invite = invites[0];
      if (invite) {
        void copyInvite(inviteUrl(invite.token)).catch(() => {});
      }
      setInviteOpen(false);
    },
    onError: withErrorToast(toast),
  });

  const sendEmailInvites = useMutation({
    mutationFn: (params: EmailInvites) =>
      api<InvitesCreated>(`/orgs/${orgId}/invites`, {
        method: "POST",
        body: { role: params.role, emails: params.emails, resend: params.resend },
      }),
    onSuccess: (_data, variables) => {
      posthog.capture("member_invited", {
        invite_type: "email",
        role: variables.role,
        count: variables.emails.length,
      });
      void invalidateInvites();
    },
    onError: withErrorToast(toast),
  });

  const revokeInvite = useMutation({
    mutationFn: (token: string) => api(`/orgs/${orgId}/invites/${token}`, { method: "DELETE" }),
    onSuccess: invalidateInvites,
    onError: withErrorToast(toast),
  });

  const sorted = useMemo(
    () =>
      sortRows<MemberDTO>(members.data ?? [], sort, {
        name: (m) => m.name.toLowerCase(),
        role: (m) => m.role,
        lastActiveAt: (m) => m.lastActiveAt,
        createdAt: (m) => m.createdAt,
      }),
    [members.data, sort],
  );

  return {
    orgId,
    members,
    invites,
    inviteOpen,
    setInviteOpen,
    removing,
    setRemoving,
    sort,
    setSort,
    sorted,
    setRole,
    setMemberCategory,
    setInviteCategory,
    removeMember,
    createInvite,
    sendEmailInvites,
    revokeInvite,
    copyInvite,
  };
}

function PersonCell({
  title,
  detail,
  avatar,
}: {
  title: string;
  detail: string;
  avatar: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {avatar}
      <div className="flex min-w-0 flex-col gap-0.5">
        <OverflowTip content={title}>
          <span className="truncate text-sm font-semibold">{title}</span>
        </OverflowTip>
        <OverflowTip content={detail}>
          <span className="truncate font-mono text-xs text-muted">{detail}</span>
        </OverflowTip>
      </div>
    </div>
  );
}

function PendingAvatar() {
  return (
    <span
      aria-hidden
      className="grid size-8 shrink-0 place-items-center rounded-full text-muted outline-[1.5px] outline-offset-[-1.5px] outline-border outline-dashed"
    >
      <IconUsers size={14} stroke={1.75} />
    </span>
  );
}

const roleFace =
  "flex h-8 max-sm:h-10 min-w-[6.5rem] items-center justify-between gap-1.5 rounded-[7px] pr-2 pl-2.5 text-sm transition-[background-color,box-shadow] duration-150 [@media(hover:hover)]:group-hover/role:bg-surface [@media(hover:hover)]:group-hover/role:smooth-shadow-ring-xs";

function RoleSelect({
  member,
  isSelf,
  onSetRole,
  onRemove,
}: {
  member: MemberDTO;
  isSelf: boolean;
  onSetRole: (role: string) => void;
  onRemove: () => void;
}) {
  return (
    <div className="group/role inline-block">
      <Menu
        label={`Mudar papel de ${member.name}`}
        trigger={
          <span className={roleFace}>
            {ROLE_LABEL[member.role]}
            <ChevronsUpDown size={13} className="shrink-0 text-muted" aria-hidden />
          </span>
        }
      >
        {ROLE_OPTIONS.map((o) => (
          <MenuItem
            key={o.value}
            onClick={() => {
              if (o.value !== member.role) onSetRole(o.value);
            }}
          >
            <span className="w-4">
              {o.value === member.role && <Check size={13} className="text-accent" />}
            </span>
            {o.label}
          </MenuItem>
        ))}
        {!isSelf && (
          <>
            <MenuSeparator />
            <MenuItem className="text-danger" onClick={onRemove}>
              <Trash2 size={14} /> Remover {member.name}
            </MenuItem>
          </>
        )}
      </Menu>
    </div>
  );
}

const rowActions =
  "flex justify-end gap-0.5 transition-opacity duration-150 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/row:opacity-100 [@media(hover:hover)]:focus-within:opacity-100";

type Columns = { actions: boolean };

function MemberRow({
  orgId,
  member,
  columns,
  canManage,
  isSelf,
  onSetRole,
  onSetCategory,
  onRemove,
}: {
  orgId: string;
  member: MemberDTO;
  columns: Columns;
  canManage: boolean;
  isSelf: boolean;
  onSetRole: (role: string) => void;
  onSetCategory: (categoryId: string | null) => void;
  onRemove: () => void;
}) {
  const categories = useCategories(orgId, "equipe");
  const category = (categories.data ?? []).find((c) => c.id === member.categoryId);
  const editable = canManage && member.role !== "owner";
  return (
    <tr className="group/row">
      <Td className="py-3">
        <PersonCell
          title={member.name}
          detail={member.email}
          avatar={
            <UserAvatar
              user={{
                id: member.userId,
                image: member.image ?? null,
                name: member.name,
                email: member.email,
              }}
              size={32}
            />
          }
        />
      </Td>
      <Td className="py-2">
        {editable ? (
          <RoleSelect member={member} isSelf={isSelf} onSetRole={onSetRole} onRemove={onRemove} />
        ) : (
          <span className="pl-2.5 text-sm text-muted">{ROLE_LABEL[member.role]}</span>
        )}
      </Td>
      <Td className="py-2">
        <div className="flex min-w-36 flex-col gap-1">
          {category && <CategoryBadge category={category} />}
          {canManage ? (
            <CategorySelect
              orgId={orgId}
              module="equipe"
              value={member.categoryId ?? null}
              onChange={onSetCategory}
              label={`Categoria de ${member.name}`}
            />
          ) : (
            !category && <span className="text-sm text-muted">Sem categoria</span>
          )}
        </div>
      </Td>
      <Td className="tnum hidden text-sm whitespace-nowrap text-muted sm:table-cell">
        <LastActive ts={member.lastActiveAt} />
      </Td>
      <Td className="tnum hidden text-sm whitespace-nowrap text-muted sm:table-cell">
        {shortDate(member.createdAt)}
      </Td>
      {columns.actions && (
        <Td className="hidden py-1.5 sm:table-cell">
          {editable && !isSelf && (
            <div className={rowActions}>
              <IconButton label={`Remover ${member.name}`} danger onClick={onRemove}>
                <Trash2 size={15} />
              </IconButton>
            </div>
          )}
        </Td>
      )}
    </tr>
  );
}

function LastActive({ ts }: { ts: number | null }) {
  const label = lastActiveLabel(ts);
  if (label === "Online agora")
    return (
      <span className="inline-flex items-center gap-1.5 text-text">
        <span aria-hidden className="size-1.5 rounded-full bg-accent-2" />
        {label}
      </span>
    );
  return <>{label}</>;
}

function InviteRow({
  orgId,
  invite,
  columns,
  copyInvite,
  onSetCategory,
  onRevoke,
}: {
  orgId: string;
  invite: InviteRowData;
  columns: Columns;
  copyInvite: (text: string) => Promise<void>;
  onSetCategory: (categoryId: string | null) => void;
  onRevoke: () => void;
}) {
  const categories = useCategories(orgId, "equipe");
  const category = (categories.data ?? []).find((c) => c.id === invite.categoryId);
  const url = inviteUrl(invite.token);
  const copy = () => void copyInvite(url).catch(() => {});
  return (
    <tr className="text-muted">
      <Td className="py-3">
        <PersonCell
          title={invite.email ? "Convidado" : "Link de convite"}
          detail={invite.email ?? "Uso único, ainda não aberto"}
          avatar={<PendingAvatar />}
        />
      </Td>
      <Td className="py-2">
        <span className="hidden pl-2.5 text-sm sm:inline">{ROLE_LABEL[invite.role]}</span>
        <div className="group/role inline-block sm:hidden">
          <Menu
            label={`Ações do convite de ${invite.email ?? "link de convite"}`}
            trigger={
              <span className={roleFace}>
                {ROLE_LABEL[invite.role]}
                <ChevronsUpDown size={13} className="shrink-0 text-muted" aria-hidden />
              </span>
            }
          >
            <MenuNote>Convite enviado. {expiresLabel(invite.expiresAt)}.</MenuNote>
            <MenuItem onClick={copy}>
              <Copy size={14} /> Copiar link de convite
            </MenuItem>
            <MenuSeparator />
            <MenuItem className="text-danger" onClick={onRevoke}>
              <Trash2 size={14} /> Revogar convite
            </MenuItem>
          </Menu>
        </div>
      </Td>
      <Td className="py-2">
        <div className="flex min-w-36 flex-col gap-1">
          {category && <CategoryBadge category={category} />}
          <CategorySelect
            orgId={orgId}
            module="equipe"
            value={invite.categoryId ?? null}
            onChange={onSetCategory}
            label="Categoria do convite"
          />
        </div>
      </Td>
      <Td className="hidden text-sm whitespace-nowrap sm:table-cell">Ainda não</Td>
      <Td className="hidden whitespace-nowrap sm:table-cell">
        <div className="flex flex-col gap-0.5">
          <span className="inline-flex items-center gap-1.5 text-sm text-text">
            <span aria-hidden className="size-1.5 rounded-full bg-butter" />
            {invite.email ? "Convite enviado" : "Link criado"}
          </span>
          <span className="text-xs tnum">{expiresLabel(invite.expiresAt)}</span>
        </div>
      </Td>
      {columns.actions && (
        <Td className="hidden py-1.5 sm:table-cell">
          <div className="flex justify-end gap-0.5">
            <IconButton label="Copiar link de convite" onClick={copy}>
              <Copy size={15} />
            </IconButton>
            <IconButton label="Revogar convite" danger onClick={onRevoke}>
              <Trash2 size={15} />
            </IconButton>
          </div>
        </Td>
      )}
    </tr>
  );
}

function MemberTable({
  management,
  canManage,
  meId,
}: {
  management: MemberManagement;
  canManage: boolean;
  meId: string | undefined;
}) {
  const { sorted, sort, setSort } = management;
  const [categoryFilter, setCategoryFilter] = useState("all");
  const categories = useCategories(management.orgId, "equipe");
  const invites: InviteRowData[] = canManage ? (management.invites.data ?? []) : [];
  const rows = useMemo(
    () => [
      ...sorted
        .filter(
          (m) =>
            categoryFilter === "all" ||
            (categoryFilter === "sem" ? !m.categoryId : m.categoryId === categoryFilter),
        )
        .map((member) => ({ kind: "member" as const, member })),
      ...invites
        .filter(
          (i) =>
            categoryFilter === "all" ||
            (categoryFilter === "sem" ? !i.categoryId : i.categoryId === categoryFilter),
        )
        .map((invite) => ({ kind: "invite" as const, invite })),
    ],
    [sorted, invites, categoryFilter],
  );
  const paged = usePaged(rows, 10);
  if (management.members.isLoading) return <TableSkeleton rows={4} />;
  if (membersFailed(management, canManage))
    return (
      <LoadError
        title="Não foi possível carregar os membros"
        onRetry={() => void retryMembers(management, canManage)}
        retrying={management.members.isFetching || management.invites.isFetching}
      />
    );
  const columns: Columns = { actions: canManage };
  return (
    <div className="flex flex-col gap-2">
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
      <Table fixed>
        <thead>
          <tr>
            <SortTh label="Pessoa" sortKey="name" sort={sort} onSort={setSort} />
            <SortTh
              label="Papel"
              sortKey="role"
              sort={sort}
              onSort={setSort}
              className="w-32 sm:w-36"
            />
            <Th className="w-44">Categoria</Th>
            <SortTh
              label="Última atividade"
              sortKey="lastActiveAt"
              sort={sort}
              onSort={setSort}
              className="hidden sm:table-cell sm:w-36"
            />
            <SortTh
              label="Entrou em"
              sortKey="createdAt"
              sort={sort}
              onSort={setSort}
              className="hidden sm:table-cell sm:w-36"
            />
            {columns.actions && (
              <Th className="hidden sm:table-cell sm:w-24">
                <span className="sr-only">Ações</span>
              </Th>
            )}
          </tr>
        </thead>
        <tbody>
          {paged.slice.map((row) =>
            row.kind === "member" ? (
              <MemberRow
                key={row.member.userId}
                orgId={management.orgId}
                member={row.member}
                columns={columns}
                canManage={canManage}
                isSelf={row.member.userId === meId}
                onSetRole={(role) => management.setRole.mutate({ userId: row.member.userId, role })}
                onSetCategory={(categoryId) =>
                  management.setMemberCategory.mutate({ userId: row.member.userId, categoryId })
                }
                onRemove={() =>
                  management.setRemoving({ userId: row.member.userId, name: row.member.name })
                }
              />
            ) : (
              <InviteRow
                key={row.invite.token}
                orgId={management.orgId}
                invite={row.invite}
                columns={columns}
                copyInvite={management.copyInvite}
                onSetCategory={(categoryId) =>
                  management.setInviteCategory.mutate({ token: row.invite.token, categoryId })
                }
                onRevoke={() => management.revokeInvite.mutate(row.invite.token)}
              />
            ),
          )}
        </tbody>
      </Table>
      <ListPager
        page={paged.page}
        pageSize={paged.pageSize}
        rows={paged.slice.length}
        total={paged.total}
        onPage={paged.setPage}
        className="rounded-xl bg-surface smooth-shadow-ring-xs"
      />
    </div>
  );
}

function resolveMyRole(
  isPlatformAdmin: boolean | undefined,
  orgRole: OrgRole | undefined,
): OrgRole {
  if (isPlatformAdmin) return "owner";
  return orgRole ?? "member";
}

function canManageOrg(role: OrgRole): boolean {
  return role === "owner" || role === "admin";
}

type MemberManagement = ReturnType<typeof useMemberManagement>;
type SeatSummary = { limit: number; taken: number; left: number; invited: ReadonlySet<string> };

/** A failed load drawn as an empty list reads as people gone, so the table says it failed (#487). */
function membersFailed(management: MemberManagement, canManage: boolean): boolean {
  const { members, invites } = management;
  return (members.isError && !members.data) || (canManage && invites.isError && !invites.data);
}

function retryMembers(management: MemberManagement, canManage: boolean) {
  return Promise.all([
    management.members.refetch(),
    canManage ? management.invites.refetch() : undefined,
  ]);
}

function rowCount(rows: readonly object[] | undefined): number {
  return rows ? rows.length : 0;
}

function seatSummary(org: UserOrg, management: MemberManagement): SeatSummary {
  const limit = org ? org.limits.members : 0;
  // At or over the cap the server refuses an invite with a 402 (#161), so offering the form offers an error.
  const taken = rowCount(management.members.data) + rowCount(management.invites.data);
  // Addresses with an open invite already hold a seat: asking again resends, so do not count them twice.
  const invited = new Set(
    (management.invites.data ?? []).flatMap((i) => (i.email ? [i.email.toLowerCase()] : [])),
  );
  return { limit, taken, left: Math.max(0, limit - taken), invited };
}

function seatLine(org: UserOrg, canManage: boolean, seats: SeatSummary, members: number): string {
  if (org.plan === "unlimited" || !canManage) {
    return members === 1 ? "1 pessoa" : `${formatInt(members)} pessoas`;
  }
  const line = `${seats.taken} de ${seats.limit} no seu plano`;
  return seats.taken > seats.limit ? `${line} (acima do limite)` : line;
}

function InviteButton({
  org,
  seats,
  management,
}: {
  org: UserOrg;
  seats: SeatSummary;
  management: MemberManagement;
}) {
  return (
    <SplitButton
      onClick={() => management.setInviteOpen(true)}
      disabled={seats.left === 0}
      title={fullSeatsHint(org, seats.limit)}
      menuLabel="Mais formas de convidar"
      menu={
        <>
          <MenuItem onClick={() => management.setInviteOpen(true)}>
            <Plus size={14} className="text-muted" /> Convidar por e-mail
          </MenuItem>
          <MenuSeparator />
          <MenuNote>Copie um link de convite de uso único para</MenuNote>
          {ROLE_OPTIONS.map((o) => (
            <MenuItem
              key={o.value}
              disabled={management.createInvite.isPending}
              onClick={() =>
                management.createInvite.mutate(oneOf(INVITABLE_ROLES, o.value, "member"))
              }
            >
              <Link size={14} className="text-muted" /> {o.label}
            </MenuItem>
          ))}
        </>
      }
    >
      <Plus size={15} aria-hidden /> Convidar
    </SplitButton>
  );
}

function MembersHeader({
  org,
  canManage,
  seats,
  management,
}: {
  org: UserOrg;
  canManage: boolean;
  seats: SeatSummary;
  management: MemberManagement;
}) {
  return (
    <PageHeader
      title="Equipe"
      help="Quem tem acesso a esta organização e convites pendentes. Convite vale 7 dias e uso único."
      sub={
        // No count from a list that failed: "0 of 3" would be wrong.
        membersFailed(management, canManage) ? undefined : (
          <span className="tnum">
            {seatLine(org, canManage, seats, rowCount(management.members.data))}
          </span>
        )
      }
      action={
        canManage ? <InviteButton org={org} seats={seats} management={management} /> : undefined
      }
    />
  );
}

function MemberOverlays({
  org,
  seats,
  management,
}: {
  org: UserOrg;
  seats: SeatSummary;
  management: MemberManagement;
}) {
  return (
    <>
      {management.removing && (
        <RemoveMemberDialog
          member={management.removing}
          onClose={() => management.setRemoving(null)}
          remove={management.removeMember}
        />
      )}
      <InvitePeopleDialog
        open={management.inviteOpen}
        onOpenChange={management.setInviteOpen}
        org={org}
        seats={seats}
        sendEmailInvites={management.sendEmailInvites}
        createInvite={management.createInvite}
      />
    </>
  );
}

function MembersView({
  org,
  userId,
  canManage,
  seats,
  management,
}: {
  org: UserOrg;
  userId: string | undefined;
  canManage: boolean;
  seats: SeatSummary;
  management: MemberManagement;
}) {
  return (
    <div className="flex flex-col">
      <MembersHeader org={org} canManage={canManage} seats={seats} management={management} />

      {canManage && seats.left === 0 && (
        <SeatsFullNotice org={org} memberLimit={seats.limit} over={seats.taken > seats.limit} />
      )}

      <MemberTable management={management} canManage={canManage} meId={userId} />

      {canManage && <MemberOverlays org={org} seats={seats} management={management} />}
    </div>
  );
}

function memberCanManage(
  org: UserOrg | null,
  currentUser: CurrentUser | null | undefined,
): boolean {
  if (!org) return false;
  const myRole = resolveMyRole(currentUser?.user.isAdmin, org.role);
  return canManageOrg(myRole) && !org.locked;
}

export function preload(qc: QueryClient, orgId: string, { org, user }: PageContext) {
  return settle([
    qc.ensureQueryData(membersQuery(orgId)),
    memberCanManage(org, user) ? qc.ensureQueryData(invitesQuery(orgId)) : undefined,
  ]);
}

export function MembersPage() {
  const { org } = useCurrentOrg();
  const currentUser = useCurrentUser();
  const canManage = memberCanManage(org, currentUser.data);
  const management = useMemberManagement(org ? org.id : "", canManage);

  // A cached shell is not permission to invite or change a role.
  if (currentUser.isLoading) return <MembersSkeleton />;
  if (!org) return <NoOrgState />;
  return (
    <MembersView
      org={org}
      userId={currentUser.data?.user.id}
      canManage={canManage}
      seats={seatSummary(org, management)}
      management={management}
    />
  );
}

function SeatsFullNotice({
  org,
  memberLimit,
  over,
}: {
  org: UserOrg;
  memberLimit: number;
  over: boolean;
}) {
  return (
    <p className="-mt-3 mb-4 max-w-prose text-xs text-pretty text-muted">
      {over
        ? `Esta organização tem mais pessoas ou convites abertos do que o plano ${TIER_LABEL[org.tier]} permite (${memberLimit}). Ninguém foi removido. Remova um membro ou revogue um convite para abrir espaço, ou faça upgrade para manter todo mundo. `
        : `Todas as vagas do plano ${TIER_LABEL[org.tier]} estão ocupadas (${memberLimit}, contando convites abertos). Remova alguém ou faça upgrade para convidar mais. `}
      <HrefLink href="/billing" className="text-accent underline-offset-2 hover:underline">
        Ver planos
      </HrefLink>
    </p>
  );
}

function fullSeatsHint(org: UserOrg, memberLimit: number): string {
  return `O plano ${TIER_LABEL[org.tier]} permite ${memberLimit} membros, contando convites abertos`;
}
