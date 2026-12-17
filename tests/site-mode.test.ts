import { describe, expect, test } from "bun:test";
import { isEliLinkSite, namesEliLink } from "../scripts/site-mode";

describe("isEliLinkSite", () => {
  test("only VITE_ELILINK_SITE=1 builds links.primire.com.br", () => {
    expect(isEliLinkSite({ VITE_ELILINK_SITE: "1" })).toBe(true);
  });

  test("no flag, or any other value, builds a self-hosted copy", () => {
    expect(isEliLinkSite({})).toBe(false);
    expect(isEliLinkSite({ VITE_ELILINK_SITE: "0" })).toBe(false);
    expect(isEliLinkSite({ VITE_ELILINK_SITE: "true" })).toBe(false);
  });
});

describe("namesEliLink", () => {
  test("matches links.primire.com.br's own deploy target and nothing else", () => {
    expect(namesEliLink(`{ "vars": { "APP_HOST": "links.primire.com.br" } }`)).toBe(true);
    expect(namesEliLink(`{ "vars": { "APP_HOST": "links.example.com" } }`)).toBe(false);
    expect(namesEliLink(`{ "vars": { "APP_HOST": "links.primire.com.br.example.net" } }`)).toBe(
      false,
    );
  });
});
