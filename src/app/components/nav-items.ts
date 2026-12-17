import {
  BuildingIcon,
  CardIcon,
  ChartIcon,
  GearIcon,
  GlobeIcon,
  GridIcon,
  KeyIcon,
  LinkIcon,
  PageIcon,
  UsersIcon,
} from "../ui/nav-icons";

export const appNavItems = [
  { to: "/dashboard", icon: GridIcon, label: "Início" },
  { to: "/analytics", icon: ChartIcon, label: "Estatísticas" },
  { to: "/links", icon: LinkIcon, label: "Links" },
  { to: "/pagina", icon: PageIcon, label: "Página" },
  { to: "/domains", icon: GlobeIcon, label: "Domínios" },
  { to: "/members", icon: UsersIcon, label: "Equipe" },
  { to: "/organization", icon: BuildingIcon, label: "Organização" },
  { to: "/api-keys", icon: KeyIcon, label: "API" },
  { to: "/billing", icon: CardIcon, label: "Plano" },
  { to: "/settings", icon: GearIcon, label: "Ajustes" },
] as const;
