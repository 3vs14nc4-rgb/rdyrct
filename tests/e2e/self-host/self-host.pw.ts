import { expect, test } from "@playwright/test";

test("the front door is the sign-in page", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("button", { name: /entrar/i })).toBeVisible();
  await expect(page).toHaveTitle("EliLink");
});

test("links.primire.com.br's pages are not there", async ({ page }) => {
  for (const path of [
    "/pricing",
    "/docs",
    "/privacy",
    "/bitly-alternative",
    "/utm-builder",
    "/branded-link-shortener",
    "/google-url-shortener",
    "/whatsapp-qr-code",
    "/vcard-qr-code",
    "/wifi-qr-code",
    "/qr-code-monkey-alternative",
    "/tinyurl-alternative",
    "/flowcode-alternative",
  ]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(404);
    await expect(
      page.getByRole("heading", { level: 1, name: "Nenhum link neste endereço." }),
    ).toBeVisible();
  }
});

test("a dead link does not advertise EliLink", async ({ page }) => {
  const res = await page.goto("/no-such-link-x9");
  expect(res?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { level: 1, name: "Nenhum link neste endereço." }),
  ).toBeVisible();
  await expect(page.getByText("Feito com EliLink")).toHaveCount(0);
});

test("a link page opened directly does not advertise EliLink either", async ({ request }) => {
  const html = await (await request.get("/link-disabled")).text();
  expect(html).not.toContain("Feito com EliLink");
});

test("nothing in the page reports to links.primire.com.br or claims its address", async ({
  request,
}) => {
  const html = await (await request.get("/login")).text();
  expect(html).not.toContain("stats.brnr.dev");
  expect(html).not.toContain('rel="canonical"');
  expect(html).not.toContain("og:image");
});

test("crawlers are asked to stay out, and links.primire.com.br's guides are gone", async ({
  request,
}) => {
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  for (const path of ["/sitemap.xml", "/llms.txt"]) {
    const body = await (await request.get(path)).text();
    expect(body, path).not.toContain("links.primire.com.br");
  }
});

test("the icons the MCP server names are served from the copy's own host", async ({ request }) => {
  for (const [path, type] of [
    ["/connector-icon.svg", "image/svg+xml"],
    ["/connector-icon.png", "image/png"],
  ]) {
    const res = await request.get(path!);
    expect(res.status(), path).toBe(200);
    expect(res.headers()["content-type"], path).toContain(type);
  }
});

test("design system: botão de ação em 1 linha com ícone, celular 390px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  const button = page.getByRole("button", { name: /entrar/i }).first();
  await expect(button).toBeVisible();
  await expect(button.locator("svg")).toHaveCount(1);
  const box = await button.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeLessThanOrEqual(44);
  const wraps = await page.evaluate(
    () =>
      [...document.querySelectorAll("h1, h2, h3, button")].filter((el) => {
        const style = getComputedStyle(el);
        return style.whiteSpace !== "nowrap" && el.getClientRects().length > 1;
      }).length,
  );
  expect(wraps).toBe(0);
});
