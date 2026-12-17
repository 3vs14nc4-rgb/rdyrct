export function errorMessage(cause: unknown, fallback = "Algo deu errado"): string {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}
