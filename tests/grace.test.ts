import { describe, expect, test } from "bun:test";
import { graceLabel } from "../src/app/lib/grace";

const DAY = 86_400_000;
const NOW = 1_700_000_000_000;

describe("graceLabel", () => {
  test("counts whole days, rounding up", () => {
    expect(graceLabel(NOW + 30 * DAY, NOW)).toBe("restam 30 dias");
    // Rounding up is what keeps the last day from reading "0 days left":
    // somebody with eight hours has a day to act, not none.
    expect(graceLabel(NOW + DAY / 3, NOW)).toBe("restam 1 dia");
  });

  test("says so once the deadline has passed", () => {
    expect(graceLabel(NOW, NOW)).toBe("o período de tolerância acabou");
    expect(graceLabel(NOW - DAY, NOW)).toBe("o período de tolerância acabou");
  });
});
