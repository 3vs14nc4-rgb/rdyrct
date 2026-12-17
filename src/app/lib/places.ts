import { formatCountry } from "@/shared/format";
export function countryName(code: string): string {
  return formatCountry(code);
}
