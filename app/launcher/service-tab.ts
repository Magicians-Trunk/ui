/**
 * The browser tab a link to a SERVICE's page opens in, named for its hostname, so that a second
 * open goes to the same tab. A named tab needs the link without `rel="noopener"`, which would
 * make the browser ignore the name. The address is one the install itself routes.
 */
export function serviceTab(url: string): string {
  const host = URL.parse(url)?.hostname ?? url;
  return `trunk-${host.replace(/\..*/, '')}`;
}
