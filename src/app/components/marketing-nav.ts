export const PRODUCT_LINKS = [
  { to: "/branded-link-shortener", label: "Links com sua marca", hint: "No seu próprio domínio" },
  { to: "/qr-code-generator", label: "Gerador de QR", hint: "Grátis, com seu logotipo" },
  { to: "/utm-builder", label: "Criador de UTM", hint: "Marque links para estatísticas" },
  { to: "/compare", label: "Comparar", hint: "Com Bitly, Rebrandly e Dub" },
  { to: "/roadmap", label: "Planos futuros", hint: "O que vem a seguir" },
  { to: "/changelog", label: "Novidades", hint: "O que saiu e quando" },
] as const;

export const MAIN_LINKS = [
  { key: "pricing", to: "/pricing", label: "Preços", hint: "Planos mensais" },
  { key: "docs", to: "/docs", label: "Documentação", hint: "API e MCP" },
] as const;

type NavKey = "product" | "pricing" | "docs" | "blog";

const PRODUCT_PATHS = new Set<string>([
  ...PRODUCT_LINKS.map((link) => link.to),
  "/bitly-alternative",
  "/rebrandly-alternative",
  "/dub-alternative",
  "/short-io-alternative",
  "/google-url-shortener",
  "/whatsapp-qr-code",
  "/vcard-qr-code",
  "/wifi-qr-code",
  "/qr-code-monkey-alternative",
  "/flowcode-alternative",
  "/tinyurl-alternative",
]);

export function currentNavKey(pathname: string): NavKey | null {
  if (pathname === "/pricing") return "pricing";
  if (pathname === "/docs") return "docs";
  if (PRODUCT_PATHS.has(pathname)) return "product";
  return null;
}
