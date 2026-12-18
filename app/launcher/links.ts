/** The schemes a to-do may lead to: the web, and steps the desktop app takes. */
export const todoSchemes = ['http:', 'https:', 'magicians-trunk:'];

/**
 * `href`, if a page may follow it: this never trusts what a SERVICE sends to be a link, and a
 * `javascript:` one would run in this page as the signed-in person.
 */
export function safeLink(href: string | undefined, schemes = ['http:', 'https:']) {
  const scheme = href === undefined ? undefined : URL.parse(href)?.protocol;
  return scheme !== undefined && schemes.includes(scheme) ? href : undefined;
}

/** Why the person can't follow a link that `safeLink` refuses, as its control's tooltip. */
export const UNSAFE_LINK = "This link isn't one The Trunk can open safely";
