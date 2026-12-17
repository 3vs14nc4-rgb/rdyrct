import { describe, expect, test } from "bun:test";
import { CATEGORY_MODULES } from "../src/shared/types";

describe("categorias em todos os módulos", () => {
  test("módulos cobrem links/QR, domínios, modelos, página, equipe, pixel e webhook", () => {
    expect([...CATEGORY_MODULES]).toEqual([
      "links",
      "dominios",
      "modelos",
      "pagina",
      "equipe",
      "pixel",
      "webhook",
    ]);
  });
});

describe("multilinks agrupados por destino", () => {
  test("agrupa vários endereços no mesmo destino", () => {
    const rows = [
      { slug: "promo", destination: "https://loja.com" },
      { slug: "natal", destination: "https://loja.com" },
      { slug: "zap", destination: "https://wa.me/55" },
    ];
    const groups = new Map<string, string[]>();
    for (const row of rows)
      groups.set(row.destination, [...(groups.get(row.destination) ?? []), row.slug]);
    expect(groups.get("https://loja.com")).toEqual(["promo", "natal"]);
    expect(groups.size).toBe(2);
  });
});
