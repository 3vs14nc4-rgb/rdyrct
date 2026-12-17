import { useState } from "react";
import * as v from "valibot";
import { limitOverridesSchema } from "@/shared/limits";
import { PLAN_LIMITS, type AdminUserRow, type LimitOverrides } from "@/shared/types";
import { Button } from "../../ui/button";
import { Dialog } from "../../ui/dialog";
import { Switch } from "../../ui/switch";
import { Field, Input } from "../../ui/field";
import { BusyContent } from "../../ui/spinner";

const NUMBER_FIELDS = [
  ["orgs", "Organizações próprias"],
  ["links", "Links"],
  ["members", "Membros"],
  ["domains", "Domínios personalizados"],
  ["analyticsDays", "Dias de estatísticas"],
  ["trackedClicks", "Cliques contados por mês"],
] as const;

type NumberKey = (typeof NUMBER_FIELDS)[number][0];
type Drafts = Partial<Record<NumberKey, string>>;
type Errors = Partial<Record<NumberKey, string>>;

function draftError(key: NumberKey, text: string): string | undefined {
  if (!text.trim()) return undefined;
  const parsed = v.safeParse(limitOverridesSchema.entries[key], Number(text));
  return parsed.success ? undefined : "Número inteiro, baixo ou alto demais";
}

function NoteField({
  value,
  setBy,
  onChange,
}: {
  value: string;
  setBy: string | null;
  onChange: (note: string) => void;
}) {
  return (
    <Field
      label="Observação"
      hint={setBy ? `Definido por último por ${setBy}.` : "Salva com estes limites."}
    >
      <Input
        value={value}
        maxLength={200}
        placeholder="Acme, US$ 199/mês, anual"
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

type Collected = { overrides: LimitOverrides; errors: Errors };

function collect(read: (key: NumberKey) => string): Collected {
  const overrides: LimitOverrides = {};
  const errors: Errors = {};
  for (const [key] of NUMBER_FIELDS) {
    const text = read(key).trim();
    const error = draftError(key, text);
    if (error) errors[key] = error;
    else if (text) overrides[key] = Number(text);
  }
  return { overrides, errors };
}

export function LimitsDialog({
  user,
  onClose,
  onSave,
  pending,
}: {
  user: AdminUserRow;
  onClose: () => void;
  onSave: (overrides: LimitOverrides | null, note: string) => void;
  pending: boolean;
}) {
  const [drafts, setDrafts] = useState<Drafts>({});
  const [note, setNote] = useState(user.limitNote ?? "");
  const [qrCustom, setQrCustom] = useState(user.limitOverrides?.qrCustom ?? false);
  const [errors, setErrors] = useState<Errors>({});
  const plan = PLAN_LIMITS[user.plan];
  const valueOf = (key: NumberKey) => drafts[key] ?? user.limitOverrides?.[key]?.toString() ?? "";

  const submit = () => {
    const { overrides, errors: found } = collect(valueOf);
    setErrors(found);
    if (Object.keys(found).length) return;
    if (qrCustom) overrides.qrCustom = true;
    onSave(Object.keys(overrides).length ? overrides : null, note.trim());
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Limites personalizados para ${user.name}`}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <p className="text-sm text-muted">
          Campos vazios mantêm o valor do plano, e um valor personalizado só pode aumentá-lo. Em um
          plano pago ou de cortesia, estes limites tornam a conta Enterprise. No Free, eles são
          mantidos, mas não contam.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {NUMBER_FIELDS.map(([key, label]) => (
            <Field key={key} label={label} error={errors[key]}>
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                className="[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                value={valueOf(key)}
                placeholder={String(plan[key])}
                onChange={(e) => {
                  setDrafts({ ...drafts, [key]: e.target.value });
                  setErrors({ ...errors, [key]: undefined });
                }}
              />
            </Field>
          ))}
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-sm">Logotipo e cores nos códigos QR, seja qual for o plano</span>
          <Switch
            label="Códigos QR personalizados"
            checked={qrCustom}
            onCheckedChange={setQrCustom}
          />
        </div>
        <NoteField value={note} setBy={user.limitSetBy} onChange={setNote} />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" type="button" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" disabled={pending}>
            <BusyContent busy={pending}>Salvar</BusyContent>
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
