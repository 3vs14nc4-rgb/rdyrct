import { describe, expect, test } from "bun:test";
import { friendlyAuthError } from "../src/app/lib/auth-errors";

describe("friendlyAuthError", () => {
  test("password too short", () => {
    expect(friendlyAuthError({ code: "PASSWORD_TOO_SHORT" })).toBe(
      "A senha precisa de pelo menos 8 caracteres.",
    );
  });

  test("password too long", () => {
    expect(friendlyAuthError({ code: "PASSWORD_TOO_LONG" })).toBe("A senha é longa demais.");
  });

  test("invalid or expired reset token", () => {
    expect(friendlyAuthError({ code: "INVALID_TOKEN" })).toBe(
      "Este link de redefinição é inválido ou expirou. Peça um novo na tela de entrar.",
    );
  });

  test("invalid email domain", () => {
    expect(friendlyAuthError({ code: "INVALID_EMAIL_DOMAIN" })).toBe("Digite um e-mail válido.");
  });

  test("raw schema error mentioning the email field", () => {
    expect(friendlyAuthError({ message: "[body.email] Invalid input" })).toBe(
      "Digite um e-mail válido.",
    );
  });

  test("unrecognized error falls back to the server's own message", () => {
    expect(friendlyAuthError({ message: "Something specific broke" })).toBe(
      "Something specific broke",
    );
  });

  test("no code and no message falls back to a generic message", () => {
    expect(friendlyAuthError({})).toBe("Algo deu errado");
  });
});
