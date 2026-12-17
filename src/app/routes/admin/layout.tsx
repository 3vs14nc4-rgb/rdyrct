/** One "Platform" sidebar entry, not four: four put "Links" in the sidebar twice (org links and every link), which invites a wrong click in an incident. */
import { Suspense, useRef } from "react";
import { TabUnderline } from "../../ui/tab-underline";
import { Link, Outlet, useLocation } from "@tanstack/react-router";
import { AdminSectionSkeleton } from "../../components/skeletons";
import { useConfig } from "../../lib/hooks";
import { Segmented } from "../../ui/segmented";
import { useUsageRange, RANGE_ITEMS } from "./usage-range";
import { StableLabel } from "../../ui/stable-label";
import {
  IconBuilding,
  IconChartBar,
  IconLink,
  IconMail,
  IconListDetails,
  IconTerminal2,
  IconUsers,
  IconCloud,
} from "@tabler/icons-react";
import { LayersIcon } from "../../ui/nav-icons";
import { Helptip } from "../../ui/misc";

const TABS = [
  { to: "/admin", end: true, label: "Uso", icon: IconChartBar },
  { to: "/admin/users", end: false, label: "Usuários", icon: IconUsers },
  { to: "/admin/orgs", end: false, label: "Organizações", icon: IconBuilding },
  { to: "/admin/links", end: false, label: "Links", icon: IconLink },
  { to: "/admin/audit", end: false, label: "Registro de auditoria", icon: IconListDetails },
  { to: "/admin/logs", end: false, label: "Logs", icon: IconTerminal2 },
  { to: "/admin/newsletter", end: false, label: "Newsletter", icon: IconMail },
  { to: "/admin/cloudflare", end: false, label: "Cloudflare", icon: IconCloud },
] as const;

function RangeControl() {
  const [range, setRange] = useUsageRange();
  return <Segmented label="Período" items={RANGE_ITEMS} value={range} onChange={setRange} />;
}

export function AdminLayout() {
  const config = useConfig().data;
  const pathname = useLocation({ select: (l) => l.pathname });
  const onUsage = pathname === "/admin" || pathname === "/admin/";
  const bar = useRef<HTMLElement>(null);
  const unverified = config && !config.emailEnabled && !config.googleEnabled;
  return (
    <div className="flex flex-col gap-5">
      {unverified && (
        <p className="rounded-lg bg-surface-2 p-3 text-xs text-muted">
          Esta instância não tem provedor de e-mail nem login com Google, então as contas não são
          verificadas e as senhas não podem ser redefinidas. Não a deixe aberta ao público. Defina
          RESEND_API_KEY para ligar a verificação.
        </p>
      )}
      <div data-platform-head className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight whitespace-nowrap">
              <LayersIcon aria-hidden className="size-5 shrink-0 text-accent" />
              Plataforma
              <Helptip
                text="Tudo, em todas as organizações: uso, usuários, links e auditoria."
                label="Ajuda: Plataforma"
              />
            </h1>
          </div>
          {onUsage && <RangeControl />}
        </div>
        <nav
          ref={bar}
          aria-label="Seções da plataforma"
          className="relative flex gap-5 overflow-x-auto shadow-[inset_0_-1px_0_var(--border)] max-sm:pr-10 max-sm:[mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)]"
        >
          {TABS.map(({ to, end, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: end, includeSearch: false }}
              className="inline-flex shrink-0 items-center gap-1.5 pb-2.5 text-sm whitespace-nowrap transition-colors"
              activeProps={{
                className: "font-semibold text-text",
                "aria-current": "page",
              }}
              inactiveProps={{ className: "text-muted [@media(hover:hover)]:hover:text-text" }}
            >
              <Icon size={15} aria-hidden />
              <StableLabel>{label}</StableLabel>
            </Link>
          ))}
          <TabUnderline bar={bar} className="h-0.5" />
        </nav>
      </div>
      {/* Local to the section: without it a tab whose chunk has not downloaded suspends past this nav too and blanks it. */}
      <Suspense fallback={<AdminSectionSkeleton />}>
        <Outlet />
      </Suspense>
    </div>
  );
}
