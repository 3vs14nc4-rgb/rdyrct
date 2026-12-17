// The server surfaces raw schema errors like "[body.email] Invalid input";
// translate the ones a user can hit into our own copy.
export function friendlyAuthError(err: { code?: string; message?: string }): string {
  if (err.code === "PASSWORD_TOO_SHORT") return "A senha precisa de pelo menos 8 caracteres.";
  if (err.code === "PASSWORD_TOO_LONG") return "A senha é longa demais.";
  if (err.code === "INVALID_TOKEN")
    return "Este link de redefinição é inválido ou expirou. Peça um novo na tela de entrar.";
  if (err.code === "INVALID_EMAIL_DOMAIN") return "Digite um e-mail válido.";
  if (err.message?.includes("[body.email]")) return "Digite um e-mail válido.";
  return err.message ?? "Algo deu errado";
}
