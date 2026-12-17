// Formatação PT-BR única do EliLink (docs/design-system.md): nenhuma tela
// formata número, data, hora, moeda ou percentual por conta própria.

export const LOCALE = "pt-BR";

type DateInput = number | string | Date;

const INT = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const DECIMAL = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const COMPACT = new Intl.NumberFormat(LOCALE, {
  notation: "compact",
  compactDisplay: "short",
  maximumFractionDigits: 1,
});
const COMPACT_WHOLE = new Intl.NumberFormat(LOCALE, {
  notation: "compact",
  compactDisplay: "short",
  maximumFractionDigits: 0,
});

/** Inteiro exato com milhar: 1234567 -> "1.234.567". */
export function formatInt(value: number): string {
  return INT.format(value);
}

/** Decimal PT-BR: 1234.5 -> "1.234,5". */
export function formatDecimal(value: number, digits = 2): string {
  if (digits === 2) return DECIMAL.format(value);
  return new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/** Compacto PT-BR: 8412 -> "8,4 mil", 1234567 -> "1,2 mi". */
export function formatCompact(value: number): string {
  return COMPACT.format(value);
}

/** Compacto curto para eixo de gráfico: nunca passa de 4 caracteres úteis. */
export function formatCompactShort(value: number): string {
  const full = formatCompact(value);
  return full.length <= 6 ? full : COMPACT_WHOLE.format(value);
}

/** Fração -> percentual: 0.123 -> "12,3%". */
export function formatPercent(fraction: number, digits = 1): string {
  return new Intl.NumberFormat(LOCALE, {
    style: "percent",
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(fraction);
}

/** Pontos percentuais já calculados: 12.3 -> "12,3%", 12 -> "12%". */
export function formatPercentPoints(points: number, digits = 0): string {
  return `${new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(points)}%`;
}

/** Valor em moeda: (1234.5, "BRL") -> "R$ 1.234,50". */
export function formatCurrency(value: number, currency = "BRL"): string {
  return new Intl.NumberFormat(LOCALE, { style: "currency", currency }).format(value);
}

/** Centavos -> moeda: 123450 -> "R$ 1.234,50". */
export function formatMoney(cents: number, currency = "BRL"): string {
  return formatCurrency(cents / 100, currency);
}

function toDate(input: DateInput): Date | undefined {
  const date = new Date(input);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

const DATE_SHORT = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const DATE_NUMERIC = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const DATE_LONG = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "long",
  year: "numeric",
});
const MONTH_DAY = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short" });
const MONTH_LONG = new Intl.DateTimeFormat(LOCALE, { month: "long" });
const WEEKDAY_LONG = new Intl.DateTimeFormat(LOCALE, { weekday: "long" });
const TIME = new Intl.DateTimeFormat(LOCALE, { hour: "2-digit", minute: "2-digit" });
const DATE_TIME = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const FULL_DATE_TIME = new Intl.DateTimeFormat(LOCALE, {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** "17 de dez. de 2026". */
export function formatDate(input: DateInput): string {
  const date = toDate(input);
  return date ? DATE_SHORT.format(date) : "—";
}

/** "17/12/2026". */
export function formatDateNumeric(input: DateInput): string {
  const date = toDate(input);
  return date ? DATE_NUMERIC.format(date) : "—";
}

/** "17 de dezembro de 2026". */
export function formatDateLong(input: DateInput): string {
  const date = toDate(input);
  return date ? DATE_LONG.format(date) : "—";
}

/** "17 de dez." (sem ano, para listas do ano corrente). */
export function formatMonthDay(input: DateInput): string {
  const date = toDate(input);
  return date ? MONTH_DAY.format(date) : "—";
}

/** "dezembro". */
export function formatMonthLong(input: DateInput): string {
  const date = toDate(input);
  return date ? MONTH_LONG.format(date) : "—";
}

/** "quinta-feira". */
export function formatWeekday(input: DateInput): string {
  const date = toDate(input);
  return date ? WEEKDAY_LONG.format(date) : "—";
}

/** "03:01". */
export function formatTime(input: DateInput): string {
  const date = toDate(input);
  return date ? TIME.format(date) : "—";
}

/** "17/12/2026 · 03:01". */
export function formatDateTime(input: DateInput): string {
  const date = toDate(input);
  return date ? DATE_TIME.format(date).replace(", ", " · ") : "—";
}

/** Cabeçalho: "quinta-feira, 17 de dezembro de 2026 · 03:01:28". */
export function formatFullDateTime(input: DateInput): string {
  const date = toDate(input);
  return date ? FULL_DATE_TIME.format(date).replace(/, (\d{2}:\d{2}:\d{2})$/, " · $1") : "—";
}

const RELATIVE = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" });
const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 86_400_000],
  ["month", 30 * 86_400_000],
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];

/** "há 3 dias", "amanhã", "agora". */
export function formatRelative(input: DateInput): string {
  const date = toDate(input);
  if (!date) return "—";
  const diff = date.getTime() - Date.now();
  for (const [unit, ms] of RELATIVE_UNITS) {
    if (Math.abs(diff) >= ms) return RELATIVE.format(Math.round(diff / ms), unit);
  }
  return RELATIVE.format(Math.round(diff / 1000), "second");
}

/** Rótulo de eixo por dia (UTC, como o servidor agrupa): "17 de dez.". */
export function formatDayTick(day: string): string {
  const date = toDate(`${day.slice(0, 10)}T00:00:00Z`);
  if (!date) return "—";
  return new Intl.DateTimeFormat(LOCALE, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

/** Rótulo de eixo por hora a partir de "YYYY-MM-DDTHH:MM": "03:00". */
export function formatHourTick(day: string): string {
  return day.slice(11, 16);
}

const DATE_TIME_SHORT = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const DATE_TIME_SECONDS = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** "17 de dez., 03:01" para listas densas. */
export function formatDateTimeShort(input: DateInput): string {
  const date = toDate(input);
  return date ? DATE_TIME_SHORT.format(date) : "—";
}

/** "17/12/2026, 03:01:28" para histórico/logs. */
export function formatDateTimeSeconds(input: DateInput): string {
  const date = toDate(input);
  return date ? DATE_TIME_SECONDS.format(date).replace(", ", " · ") : "—";
}

/** "quinta-feira, 17 de dezembro às 03:01". */
export function formatWhenWords(input: DateInput): string {
  const date = toDate(input);
  if (!date) return "—";
  return `${WEEKDAY_LONG.format(date)}, ${date.getDate()} de ${MONTH_LONG.format(date)} às ${TIME.format(date)}`;
}

/** Dia da semana em UTC (agrupamento do servidor): "quinta-feira". */
export function formatWeekdayUtc(input: DateInput): string {
  const date = toDate(input);
  return date
    ? new Intl.DateTimeFormat(LOCALE, { weekday: "long", timeZone: "UTC" }).format(date)
    : "—";
}

/** Nome do país em PT-BR a partir do código ISO: "BR" -> "Brasil". */
const COUNTRY_NAMES = new Intl.DisplayNames(LOCALE, { type: "region" });
export function formatCountry(code: string): string {
  try {
    return COUNTRY_NAMES.of(code) ?? code;
  } catch {
    return code;
  }
}

/** Fuso do aparelho, para rótulo de agendamento. */
export function localTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Mês longo em UTC (virada de mês do servidor): "dezembro". */
export function formatMonthLongUtc(input: DateInput): string {
  const date = toDate(input);
  return date
    ? new Intl.DateTimeFormat(LOCALE, { month: "long", timeZone: "UTC" }).format(date)
    : "—";
}

/** "1 de janeiro" em UTC. */
export function formatDayMonthLongUtc(input: DateInput): string {
  const date = toDate(input);
  return date
    ? new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long", timeZone: "UTC" }).format(
        date,
      )
    : "—";
}

/** Apelidos curtos usados nas telas de estatística. */
export const formatNumber = formatCompact;
export const formatNumberShort = formatCompactShort;
