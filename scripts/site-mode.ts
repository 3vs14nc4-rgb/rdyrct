/**
 * Set `VITE_ELILINK_SITE` in the shell or the gitignored `.env`, never a committed file: a fork copies it and would
 * get the original site's pages. Read via `loadEnv` because `bunx vite` runs under Node, which does not load `.env`.
 */
import { loadEnv } from "vite";

const ROOT = new URL("..", import.meta.url).pathname;

export function isEliLinkSite(env = loadEnv("production", ROOT, "VITE_ELILINK_SITE")): boolean {
  return env.VITE_ELILINK_SITE === "1";
}

/** On a fork this means `bun run setup` has not run yet; deploy.ts also uses it to catch a flag that disagrees with the target. */
export function namesEliLink(wrangler: string): boolean {
  return /"APP_HOST"\s*:\s*"links\.primire\.com\.br"/.test(wrangler);
}
