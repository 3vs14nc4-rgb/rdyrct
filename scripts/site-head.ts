/** A fork must not report its visitors to the original site's analytics or claim its canonical URL, so a build that is not the original site drops what sits between SITE_ONLY markers. */
const BLOCK =
  /[ \t]*<!-- links\.primire\.com\.br only -->[\s\S]*?<!-- \/links\.primire\.com\.br only -->\n?/g;

export function siteHead(html: string, site: boolean) {
  return site ? html : html.replace(BLOCK, "");
}
