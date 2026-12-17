import { PRERENDERED_PUBLIC_PATHS } from "./page-meta";

/** Whether this build is links.primire.com.br itself, not a self-hosted copy. vite.config.ts writes it in as a
 * constant, so the bundler drops whatever it guards from a fork. */
export const ELILINK_SITE = import.meta.env.VITE_ELILINK_SITE === "1";

export const POSTHOG_CONFIGURED = false; // telemetry removed in this fork

export const SITE_ONLY_PATHS: ReadonlySet<string> = new Set([
  ...PRERENDERED_PUBLIC_PATHS,
  "/report",
]);
