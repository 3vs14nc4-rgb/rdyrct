/** Fonte única da versão do EliLink. Cada atualização sobe o patch: 1.0.0 → 1.0.1 → 1.0.2. */
export const APP_NAME = "EliLink";
export const APP_VERSION = "1.0.0";

export const CHANGELOG: { version: string; date: string; notes: string[] }[] = [
  {
    version: "1.0.0",
    date: "2026-12-17",
    notes: [
      "Lançamento do EliLink em links.primire.com.br",
      "Interface em português, marca Primire, mobile estilo app",
      "Convite por link copiável, logo no QR sem R2",
      "Paginação, setas de comparação, helptips e ícones nos títulos",
    ],
  },
];
