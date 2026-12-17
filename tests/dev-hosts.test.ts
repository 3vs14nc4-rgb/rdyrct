import { expect, test } from "bun:test";
import { devHostVars, label } from "../scripts/dev-hosts";

test("a branch becomes one DNS label", () => {
  expect(label("ui-evolved")).toBe("ui-evolved");
  expect(label("feat/Links_Bulk")).toBe("feat-links-bulk");
  expect(label("--x--")).toBe("x");
  expect(label("a".repeat(80))).toHaveLength(40);
  // The cut lands on a hyphen: a label may not end with one.
  expect(label(`feature/${"a".repeat(31)}-x`)).toBe(`feature-${"a".repeat(31)}`);
});

test("the Worker's addresses all follow the app's host", () => {
  expect(
    devHostVars({
      name: "elilink-x",
      app: "https://elilink-x.local",
      mail: "https://elilink-x-mail.local",
      google: "https://elilink-x-google.local",
    }),
  ).toEqual({
    APP_URL: "https://elilink-x.local",
    APP_HOST: "elilink-x.local",
    SHARED_LINK_HOST: "elilink-x.local",
    RESEND_BASE_URL: "https://elilink-x-mail.local",
    GOOGLE_EMULATOR_URL: "https://elilink-x-google.local",
  });
});
