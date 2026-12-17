import { describe, expect, test } from "bun:test";
import {
  formatCompact,
  formatCurrency,
  formatDate,
  formatDateNumeric,
  formatDateTime,
  formatDecimal,
  formatInt,
  formatMoney,
  formatPercent,
  formatPercentPoints,
  formatTime,
} from "../src/shared/format";

describe("formatação PT-BR única", () => {
  test("número com milhar e decimal com vírgula", () => {
    expect(formatInt(1234567)).toBe("1.234.567");
    expect(formatInt(0)).toBe("0");
    expect(formatDecimal(1234.5)).toBe("1.234,50");
    expect(formatCompact(8412)).toContain("mil");
  });

  test("moeda R$ e percentual", () => {
    expect(formatCurrency(1234.5)).toContain("R$");
    expect(formatCurrency(1234.5)).toContain("1.234,50");
    expect(formatMoney(123450)).toContain("1.234,50");
    expect(formatPercent(0.123)).toBe("12,3%");
    expect(formatPercentPoints(12)).toBe("12%");
    expect(formatPercentPoints(12.34, 1)).toBe("12,3%");
  });

  test("data e hora PT-BR", () => {
    const at = new Date(2026, 11, 17, 3, 1);
    expect(formatDateNumeric(at)).toBe("17/12/2026");
    expect(formatDate(at)).toContain("2026");
    expect(formatTime(at)).toBe("03:01");
    expect(formatDateTime(at)).toBe("17/12/2026 · 03:01");
    expect(formatDate("não é data")).toBe("—");
  });
});
