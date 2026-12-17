import { expect, test, type Page } from "@playwright/test";
import { signUpAndVerify } from "./resend";
import { appUrl } from "./environment";
import { queryRows } from "./db";

const password = "test-password-123";

async function orgOf(page: Page, email: string) {
  const [{ id }] = await queryRows<{ id: string }>(
    page,
    `SELECT o.id FROM orgs o
       JOIN org_members m ON m.org_id = o.id
       JOIN user u ON u.id = m.user_id
      WHERE u.email = ?`,
    [email],
  );
  return id;
}

test("categoria de links filtra e multilinks agrupam por destino", async ({ page }) => {
  const email = `categorias-${Date.now()}@gmail.com`;
  await signUpAndVerify(page, email, password);
  const org = await orgOf(page, email);

  const catRes = await page.request.post(`${appUrl}/api/orgs/${org}/categories`, {
    data: { module: "links", name: "Natal", color: "#2f6b45", icon: "🎄" },
  });
  expect(catRes.ok()).toBe(true);
  // SAFETY: a API de categorias devolve o DTO com id.
  const category = (await catRes.json()) as { id: string };

  for (const title of ["Promo A", "Promo B"]) {
    const made = await page.request.post(`${appUrl}/api/orgs/${org}/links`, {
      data: { destination: "https://example.com/loja", title, categoryId: category.id },
    });
    expect(made.ok()).toBe(true);
  }
  const other = await page.request.post(`${appUrl}/api/orgs/${org}/links`, {
    data: { destination: "https://example.com/outro", title: "Outro" },
  });
  expect(other.ok()).toBe(true);

  await page.goto("/links");
  await expect(page.getByText("Natal").first()).toBeVisible();
  await page.getByRole("button", { name: "Destinos" }).click();
  await expect(page.getByText("https://example.com/loja")).toBeVisible();
  await expect(page.getByText("2 links")).toBeVisible();

  const del = await page.request.delete(`${appUrl}/api/orgs/${org}/categories/${category.id}`);
  expect(del.ok()).toBe(true);
  await page.reload();
  await expect(page.getByText("Promo A")).toBeVisible();
});
