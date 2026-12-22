/** An IPv4 address, as a URL gives it. It has no name before its first dot. */
const IP_ADDRESS = /^\d+(?:\.\d+){3}$/u;

/**
 * The browser tab a link to a SERVICE's page opens in, named for the first part of its hostname, or
 * for the whole of an IP address, so that a second open goes to the same tab. A named tab needs the link without `rel="noopener"`, which would
 * make the browser ignore the name. The address is one the install itself routes.
 */
export function serviceTab(url: string): string {
  const host = URL.parse(url)?.hostname ?? url;
  return `trunk-${IP_ADDRESS.test(host) ? host : host.replace(/\..*/, '')}`;
}
