import type { LinkInput } from "@/shared/types";

/** Cola a lista: uma linha por link, "destino" ou "final destino". */
export function parseBulkLines(text: string): LinkInput[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split(/\s+/);
      if (parts.length >= 2 && !parts[0].includes(".") && !parts[0].includes("/"))
        return { slug: parts[0], destination: parts.slice(1).join(" ") };
      return { destination: line };
    });
}
