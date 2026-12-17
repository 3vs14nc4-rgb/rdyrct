import { describe, expect, test } from "bun:test";
import {
  deviceOf,
  hashLinkPassword,
  healthOf,
  isSocialCrawler,
  parseCountryRules,
  pickDestination,
  verifyLinkPassword,
} from "../src/worker/link-features";
import { parseBulkLines } from "../src/app/lib/bulk-lines";

describe("senha do link", () => {
  test("hash confere só com a senha certa", async () => {
    const stored = await hashLinkPassword("link-1234567890", "segredo");
    expect(stored).not.toContain("segredo");
    expect(await verifyLinkPassword(stored, "segredo")).toBe(true);
    expect(await verifyLinkPassword(stored, "errada")).toBe(false);
    expect(await verifyLinkPassword("lixo", "segredo")).toBe(false);
  });
});

describe("destino por país, aparelho e A/B", () => {
  const rules = {
    url: "https://exemplo.com/a",
    androidUrl: "https://exemplo.com/android",
    iosUrl: "https://exemplo.com/ios",
    countryRules: "BR=https://exemplo.com/br\nUS=https://exemplo.com/us",
    abUrl: "https://exemplo.com/b",
    abSplit: 50,
  };

  test("país ganha do aparelho", () => {
    expect(pickDestination(rules, { userAgent: "Android", country: "BR", random: 0.9 })).toEqual({
      url: "https://exemplo.com/br",
      variant: "pais",
    });
  });

  test("aparelho ganha do A/B", () => {
    expect(
      pickDestination(rules, { userAgent: "iPhone", country: "PT", random: 0.9 }).variant,
    ).toBe("ios");
    expect(deviceOf("Mozilla Android 14")).toBe("android");
  });

  test("A/B respeita a divisão", () => {
    const noDevice = { url: rules.url, abUrl: rules.abUrl, abSplit: 50 };
    expect(
      pickDestination(noDevice, { userAgent: "Windows", country: "", random: 0.1 }).variant,
    ).toBe("a");
    expect(
      pickDestination(noDevice, { userAgent: "Windows", country: "", random: 0.9 }).variant,
    ).toBe("b");
  });

  test("regras de país ignoram linhas inválidas", () => {
    const map = parseCountryRules("br=https://a.com\nXX\nTOOLONG=https://b.com");
    expect(map.get("BR")).toBe("https://a.com");
    expect(map.size).toBe(1);
  });
});

describe("saúde e robô social", () => {
  test("status bom e quebrado", () => {
    expect(healthOf(200)).toBe("ok");
    expect(healthOf(302)).toBe("ok");
    expect(healthOf(404)).toBe("quebrado");
    expect(healthOf(null)).toBe("quebrado");
  });

  test("robôs de prévia", () => {
    expect(isSocialCrawler("WhatsApp/2.0")).toBe(true);
    expect(isSocialCrawler("facebookexternalhit/1.1")).toBe(true);
    expect(isSocialCrawler("Mozilla/5.0")).toBe(false);
  });
});

describe("criar em lote", () => {
  test("lê destino solto e final escolhido", () => {
    expect(parseBulkLines("https://a.com\npromo https://b.com/x\n\n")).toEqual([
      { destination: "https://a.com" },
      { slug: "promo", destination: "https://b.com/x" },
    ]);
  });
});
