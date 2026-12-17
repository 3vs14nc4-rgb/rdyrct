import { useNavigate } from "@tanstack/react-router";
import { IconCalendar } from "@tabler/icons-react";
import { Segmented } from "../ui/segmented";
import { presetId, type RangePreset } from "../lib/insights-data";

/** Clicks are kept 400 days whatever the plan, so a locked range is hidden, not gone (#163). */
function lockedHint(preset: RangePreset): string {
  const plan = preset.days > 30 ? "Pro" : "Um plano pago";
  return `${plan} mostra os últimos ${preset.days} dias. Os cliques ficam guardados por 400 dias, então estão todos lá quando você fizer upgrade.`;
}

export function RangeControl({
  presets,
  maxDays,
  days,
  bucket,
  onChange,
}: {
  presets: readonly RangePreset[];
  maxDays: number;
  days: number;
  bucket: "day" | "hour";
  onChange: (preset: RangePreset) => void;
}) {
  const navigate = useNavigate();
  return (
    <Segmented
      label="Período"
      items={presets.map((p) => ({
        id: presetId(p),
        label: p.label,
        icon: IconCalendar,
        locked: p.days > maxDays,
        hint: p.days > maxDays ? lockedHint(p) : undefined,
      }))}
      value={presetId({ days, bucket })}
      onChange={(id) => {
        const p = presets.find((x) => presetId(x) === id);
        if (p) onChange(p);
      }}
      onLocked={() => void navigate({ to: "/billing" })}
    />
  );
}
