import { useId } from "react";
import { Popover } from "@base-ui/react/popover";
import { buttonClass } from "../../ui/button-class";
import { Field, Select } from "../../ui/field";
import { Skeleton } from "../../ui/skeleton";
import { fullNumber } from "./admin-kit";
import { oneOf } from "@/shared/lookup";
import {
  ACTIVE_WITHIN_DAYS,
  AUDIENCE_PLANS,
  AUDIENCE_STAGES,
  MARKETING_LIST_LABELS,
  MARKETING_LISTS,
  type AudienceFilter,
  type AudiencePlan,
  type AudienceStage,
  type MarketingList,
  type NewsletterAudienceCount,
} from "@/shared/types";

const STAGE_LABELS = {
  any: "Todos",
  new: "Novos",
  active: "Ativos",
  slipping: "Se afastando",
} satisfies Record<AudienceStage, string>;

const STAGE_OPTIONS = {
  any: "Todos",
  new: "Novos: ainda sem link",
  active: `Ativos: voltaram nos últimos ${ACTIVE_WITHIN_DAYS} dias`,
  slipping: `Se afastando: sem voltar há ${ACTIVE_WITHIN_DAYS} dias`,
} satisfies Record<AudienceStage, string>;

const PLAN_LABELS = { any: "Qualquer plano", free: "Free", paid: "Pago" } satisfies Record<
  AudiencePlan,
  string
>;

const STAGE_WORDS = {
  any: null,
  new: "ainda não criaram um link",
  active: `criaram um link e voltaram nos últimos ${ACTIVE_WITHIN_DAYS} dias`,
  slipping: `criaram um link, mas não voltam há ${ACTIVE_WITHIN_DAYS} dias`,
} satisfies Record<AudienceStage, string | null>;
const PLAN_WORDS = {
  any: null,
  free: "estão no Free",
  paid: "estão em um plano pago",
} satisfies Record<AudiencePlan, string | null>;

const PLAN_NOUN = {
  any: "contas",
  free: "contas Free",
  paid: "contas pagas",
} satisfies Record<AudiencePlan, string>;
const STAGE_SUFFIX = {
  any: "",
  new: " ainda sem link",
  active: ` de volta nos últimos ${ACTIVE_WITHIN_DAYS} dias`,
  slipping: ` sem voltar há ${ACTIVE_WITHIN_DAYS} dias`,
} satisfies Record<AudienceStage, string>;

function audienceSummary(list: MarketingList, filter: AudienceFilter): string {
  const everyone = filter.stage === "any" && filter.plan === "any";
  const who = everyone ? "todo mundo" : `${PLAN_NOUN[filter.plan]}${STAGE_SUFFIX[filter.stage]}`;
  return `${MARKETING_LIST_LABELS[list]} · ${who}`;
}

export function audienceTail(n: number, list: MarketingList, filter: AudienceFilter): string {
  const clauses = [PLAN_WORDS[filter.plan], STAGE_WORDS[filter.stage]].filter(Boolean);
  const who = clauses.length > 0 ? ` que ${clauses.join(" e ")}` : "";
  return `${n === 1 ? "pessoa" : "pessoas"} em ${MARKETING_LIST_LABELS[list]}${who}`;
}

export function filterLabels(filter: AudienceFilter): string[] {
  return [
    filter.stage === "any" ? null : STAGE_LABELS[filter.stage],
    filter.plan === "any" ? null : PLAN_LABELS[filter.plan],
  ].filter((label) => label !== null);
}

export function AudienceField({
  list,
  filter,
  counted,
  stale,
  disabled,
  onList,
  onFilter,
}: {
  list: MarketingList;
  filter: AudienceFilter;
  counted: NewsletterAudienceCount | undefined;
  stale: boolean;
  disabled: boolean;
  onList: (list: MarketingList) => void;
  onFilter: (filter: AudienceFilter) => void;
}) {
  const labelId = useId();
  const summaryId = useId();
  return (
    <div className="flex min-w-0 flex-col">
      <span id={labelId} className="mb-1.5 text-xs text-muted">
        Público
      </span>
      <Popover.Root>
        <div className="flex min-h-10 items-center justify-between gap-3 rounded-lg bg-surface py-1 pr-1 pl-3 smooth-shadow-ring-xs">
          <span id={summaryId} className="min-w-0 truncate text-sm font-medium">
            {audienceSummary(list, filter)}
          </span>
          <Popover.Trigger
            disabled={disabled}
            aria-describedby={summaryId}
            className={buttonClass({ variant: "ghost", size: "sm" })}
          >
            Editar público
          </Popover.Trigger>
        </div>
        <Popover.Portal>
          <Popover.Positioner sideOffset={8} align="end" collisionPadding={8} className="z-50">
            <Popover.Popup className="flex w-[min(320px,calc(100vw-1.5rem))] origin-[var(--transform-origin)] flex-col gap-3 rounded-xl bg-surface p-4 smooth-shadow-ring-xl transition-[opacity,scale,filter] duration-150 ease-out data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[ending-style]:blur-[4px] data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0 motion-reduce:transition-none">
              <Popover.Title className="sr-only">Público</Popover.Title>
              <Field label="Lista">
                <Select
                  value={list}
                  onChange={(e) => onList(oneOf(MARKETING_LISTS, e.target.value, list))}
                >
                  {MARKETING_LISTS.map((id) => (
                    <option key={id} value={id}>
                      {MARKETING_LIST_LABELS[id]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Etapa">
                <Select
                  value={filter.stage}
                  onChange={(e) =>
                    onFilter({
                      ...filter,
                      stage: oneOf(AUDIENCE_STAGES, e.target.value, filter.stage),
                    })
                  }
                >
                  {AUDIENCE_STAGES.map((id) => (
                    <option key={id} value={id}>
                      {STAGE_OPTIONS[id]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Plano">
                <Select
                  value={filter.plan}
                  onChange={(e) =>
                    onFilter({
                      ...filter,
                      plan: oneOf(AUDIENCE_PLANS, e.target.value, filter.plan),
                    })
                  }
                >
                  {AUDIENCE_PLANS.map((id) => (
                    <option key={id} value={id}>
                      {PLAN_LABELS[id]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Popover.Description className="text-xs text-pretty text-muted">
                Só pessoas que aceitaram entrar na lista, verificaram o endereço e não estão
                banidas.
              </Popover.Description>
              <Popover.Close className={buttonClass({ variant: "outline", className: "w-full" })}>
                Pronto
              </Popover.Close>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      <div aria-live="polite" className="mt-1.5 flex min-h-5 items-center text-xs text-muted">
        {counted === undefined ? (
          <Skeleton className="h-3.5 w-56 max-w-full" />
        ) : (
          <p
            data-testid="newsletter-audience"
            aria-busy={stale}
            className={stale ? "opacity-50 transition-opacity" : "transition-opacity"}
          >
            <span className="font-semibold text-text tabular-nums">
              {fullNumber(counted.count)}
            </span>{" "}
            {audienceTail(counted.count, counted.list, counted.filter)}.
          </p>
        )}
      </div>
    </div>
  );
}
