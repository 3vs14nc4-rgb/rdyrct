import { beforeEach, expect, it } from "vitest";
import { env } from "cloudflare:workers";
import { reset } from "cloudflare:test";
import { hashPassword } from "../../src/worker/password";
import {
  TEST_PASSWORD,
  adminCookie,
  applyTestMigrations,
  fetchWorker,
  freeOwnerCookie,
  signInCookie,
} from "./support";

beforeEach(async () => {
  await reset();
  await applyTestMigrations();
});

const json = (cookie: string, body?: Record<string, string | boolean>): RequestInit => ({
  method: body === undefined ? "GET" : "POST",
  headers: { cookie, "content-type": "application/json", origin: "http://localhost" },
  body: body === undefined ? undefined : JSON.stringify(body),
});

it("admin semeado com senha temporária fica bloqueado até trocar", async () => {
  await env.DB.batch([
    env.DB.prepare(
      "insert into user (id, name, email, email_verified, is_admin, must_change_password, plan, created_at, updated_at) values ('admin-1', 'Eliel', 'admin@example.com', 1, 1, 1, 'pro', 0, 0)",
    ),
    env.DB.prepare(
      "insert into account (id, account_id, provider_id, user_id, password, created_at, updated_at) values ('acct-1', 'admin-1', 'credential', 'admin-1', ?, 0, 0)",
    ).bind(await hashPassword("admin")),
  ]);
  const cookie = await signInCookie("admin@example.com", "admin");

  const me = await fetchWorker(new Request("http://localhost/api/user", json(cookie)));
  expect(me.status).toBe(200);
  expect(await me.json()).toMatchObject({
    user: { isAdmin: true, mustChangePassword: true },
  });

  const blocked = await fetchWorker(new Request("http://localhost/api/admin/users", json(cookie)));
  expect(blocked.status).toBe(403);
  expect(await blocked.json()).toMatchObject({ code: "MUST_CHANGE_PASSWORD" });

  const same = await fetchWorker(
    new Request(
      "http://localhost/api/auth/change-password",
      json(cookie, { currentPassword: "admin", newPassword: "admin" }),
    ),
  );
  // better-auth valida o mínimo (8) antes do hook: 400 ou 403, nunca 200.
  expect([400, 403]).toContain(same.status);

  const changed = await fetchWorker(
    new Request(
      "http://localhost/api/auth/change-password",
      json(cookie, {
        currentPassword: "admin",
        newPassword: "senha-nova-forte",
        revokeOtherSessions: true,
      }),
    ),
  );
  expect(changed.status).toBe(200);

  const fresh = await signInCookie("admin@example.com", "senha-nova-forte");
  const after = await fetchWorker(new Request("http://localhost/api/user", json(fresh)));
  expect(await after.json()).toMatchObject({
    user: { mustChangePassword: false },
  });
  const users = await fetchWorker(new Request("http://localhost/api/admin/users", json(fresh)));
  expect(users.status).toBe(200);
});

it("usuário comum não acessa a área admin e o admin reseta a senha dele", async () => {
  const admin = await adminCookie();
  const free = await freeOwnerCookie();

  const denied = await fetchWorker(new Request("http://localhost/api/admin/users", json(free)));
  expect(denied.status).toBe(404);

  const resetRes = await fetchWorker(
    new Request("http://localhost/api/admin/users/free-1/reset-password", json(admin, {})),
  );
  expect(resetRes.status).toBe(200);
  // SAFETY: a rota admin responde exatamente { temporaryPassword } (admin.ts).
  const { temporaryPassword } = (await resetRes.json()) as { temporaryPassword: string };
  expect(temporaryPassword.length).toBeGreaterThanOrEqual(8);

  // Sessão antiga caiu e a senha velha não entra mais; a temporária entra bloqueada.
  const stale = await fetchWorker(new Request("http://localhost/api/user", json(free)));
  expect(stale.status).toBe(401);
  const cookie = await signInCookie("free@example.com", temporaryPassword);
  const me = await fetchWorker(new Request("http://localhost/api/user", json(cookie)));
  expect(await me.json()).toMatchObject({
    user: { isAdmin: false, mustChangePassword: true },
  });
  expect(TEST_PASSWORD).not.toBe(temporaryPassword);
});
