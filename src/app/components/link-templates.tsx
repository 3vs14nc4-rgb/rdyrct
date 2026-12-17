import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import {
  IconBrandInstagram,
  IconBrandWhatsapp,
  IconCalendarEvent,
  IconReceipt,
  IconTemplate,
} from "@tabler/icons-react";
import type { LinkInput } from "@/shared/types";
import { api } from "../lib/api";
import { useCurrentOrg } from "../lib/current-org";
import { cn } from "../ui/cn";
import { Helptip } from "../ui/misc";
import { CategoryBadge, useCategories } from "./categories";
import { Select } from "../ui/field";

interface OrgLinkTemplate {
  id: string;
  name: string;
  destination: string;
  title: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  categoryId: string | null;
}

type TemplatePatch = Pick<
  LinkInput,
  "destination" | "title" | "utmSource" | "utmMedium" | "utmCampaign"
>;

interface BuiltinTemplate {
  name: string;
  icon: ComponentType<{ size?: number; className?: string; "aria-hidden"?: boolean }>;
  patch: TemplatePatch;
}

const waText = (text: string) => `https://wa.me/55?text=${encodeURIComponent(text)}`;

const BUILTIN_TEMPLATES: BuiltinTemplate[] = [
  {
    name: "WhatsApp",
    icon: IconBrandWhatsapp,
    patch: {
      destination: "https://wa.me/55",
      title: "WhatsApp",
      utmSource: "whatsapp",
      utmMedium: "link",
      utmCampaign: "",
    },
  },
  {
    name: "Instagram",
    icon: IconBrandInstagram,
    patch: {
      destination: "https://instagram.com/",
      title: "Instagram",
      utmSource: "instagram",
      utmMedium: "perfil",
      utmCampaign: "",
    },
  },
  {
    name: "Orçamento",
    icon: IconReceipt,
    patch: {
      destination: waText("Olá! Quero um orçamento."),
      title: "Orçamento pelo WhatsApp",
      utmSource: "whatsapp",
      utmMedium: "orcamento",
      utmCampaign: "",
    },
  },
  {
    name: "Agendamento",
    icon: IconCalendarEvent,
    patch: {
      destination: waText("Olá! Quero agendar um horário."),
      title: "Agendamento pelo WhatsApp",
      utmSource: "whatsapp",
      utmMedium: "agendamento",
      utmCampaign: "",
    },
  },
];

function TemplateButton({
  name,
  badge,
  icon: Icon,
  onApply,
}: {
  name: string;
  badge?: ReactNode;
  icon?: BuiltinTemplate["icon"];
  onApply: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onApply}
      className={cn(
        "inline-flex min-h-10 min-w-0 items-center gap-1.5 rounded-lg bg-surface px-3 text-[13px] font-medium smooth-shadow-ring-xs",
        "transition-colors focus-visible:outline-2 focus-visible:outline-accent",
        "[@media(hover:hover)]:hover:bg-surface-2 [@media(hover:hover)]:hover:text-accent",
      )}
    >
      {Icon ? (
        <Icon size={16} aria-hidden className="shrink-0 text-accent" />
      ) : (
        <IconTemplate size={16} aria-hidden className="shrink-0 text-accent" />
      )}
      <span className="truncate">{name}</span>
      {badge}
    </button>
  );
}

/** Modelos prontos (criação): preenchem destino, título e UTM de uma vez. */
export function LinkTemplates({
  form,
  setForm,
  active,
}: {
  form: LinkInput;
  setForm: (next: LinkInput) => void;
  /** Só busca os modelos da organização com o editor aberto. */
  active: boolean;
}) {
  const { org } = useCurrentOrg();
  const orgId = org?.id ?? "";
  const [orgTemplates, setOrgTemplates] = useState<OrgLinkTemplate[]>([]);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const categories = useCategories(orgId, "modelos");

  useEffect(() => {
    if (!active || !orgId) return;
    let cancelled = false;
    api<OrgLinkTemplate[]>(`/orgs/${orgId}/templates`)
      .then((rows) => {
        if (!cancelled && Array.isArray(rows)) setOrgTemplates(rows);
      })
      .catch(() => {
        // Sem modelos da organização, ficam só os prontos.
      });
    return () => {
      cancelled = true;
    };
  }, [active, orgId]);

  const apply = (patch: TemplatePatch) => setForm({ ...form, ...patch });

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold">
        <span className="flex items-center gap-1.5">
          <IconTemplate size={16} aria-hidden className="shrink-0 text-accent" />
          Modelos prontos
          <Helptip
            label="Ajuda: modelos prontos"
            text="Um toque preenche destino, título e tags UTM. Nos modelos de WhatsApp, complete o número depois do 55 (DDD + número). Você pode mudar tudo antes de salvar."
          />
        </span>
      </legend>
      <div className="w-56 max-w-full">
        <Select
          aria-label="Filtro de categoria dos modelos"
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
      <div className="flex flex-wrap gap-1.5">
        {BUILTIN_TEMPLATES.map((template) => (
          <TemplateButton
            key={template.name}
            name={template.name}
            icon={template.icon}
            onApply={() => apply(template.patch)}
          />
        ))}
        {orgTemplates
          .filter(
            (t) =>
              categoryFilter === "all" ||
              (categoryFilter === "sem" ? !t.categoryId : t.categoryId === categoryFilter),
          )
          .map((template) => (
            <TemplateButton
              key={template.id}
              name={template.name}
              badge={(() => {
                const c = (categories.data ?? []).find((x) => x.id === template.categoryId);
                return c ? <CategoryBadge category={c} /> : undefined;
              })()}
              onApply={() =>
                apply({
                  destination: template.destination ?? "",
                  title: template.title ?? "",
                  utmSource: template.utmSource ?? "",
                  utmMedium: template.utmMedium ?? "",
                  utmCampaign: template.utmCampaign ?? "",
                })
              }
            />
          ))}
      </div>
    </fieldset>
  );
}
