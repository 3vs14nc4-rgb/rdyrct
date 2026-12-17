import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { reset } from "cloudflare:test";
import {
  adminCookie,
  applyTestMigrations,
  fetchWorker,
  freeOwnerCookie,
  jsonBody,
} from "./support";

beforeEach(applyTestMigrations);
afterEach(() => reset());

const get = (cookie: string) =>
  fetchWorker(new Request("http://localhost/api/admin/cloudflare", { headers: { cookie } }));

describe("integração Cloudflare no admin", () => {
  it("admin vê serviços, limites Free e passo a passo da LaColmeia, sem credencial", async () => {
    const res = await get(await adminCookie());
    expect(res.status).toBe(200);
    const body = await jsonBody<{ version: string; bindings: unknown[] }>(res);
    expect(body.version).toBe("1.0.4");
    expect(Array.isArray(body.bindings)).toBe(true);
    expect(body).not.toHaveProperty("cfApiToken");
    expect(JSON.stringify(body)).toContain("links.lacolmeia.com.br");
    expect(JSON.stringify(body)).toContain("Free");
  });

  it("usuário comum não acessa (404)", async () => {
    const res = await get(await freeOwnerCookie());
    expect(res.status).toBe(404);
  });
});
