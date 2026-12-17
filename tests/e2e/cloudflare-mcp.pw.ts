import { expect, test } from "@playwright/test";
import { signUpAndVerify } from "./resend";

test("aba MCP gera chave e copia configuração; admin Cloudflare é só do admin", async ({
  page,
}) => {
  await signUpAndVerify(page, `mcp-${Date.now()}@gmail.com`, "SenhaTeste123!");
  await page.goto("/api-keys");
  await expect(page.getByText("Chave pro MCP")).toBeVisible();
  await page.getByRole("button", { name: /Gerar chave MCP/ }).click();
  await expect(page.getByText(/mcpServers/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Copiar configuração com a chave/ })).toBeVisible();
  await page.getByRole("button", { name: /Documentação/ }).click();
  await expect(page.getByText("Rotas principais")).toBeVisible();
  await expect(page.getByText(/POST \/api\/orgs/)).toBeVisible();
  await page.goto("/admin/cloudflare");
  await expect(page.getByText("Integração Cloudflare")).toHaveCount(0);
});
