/** Whether the page is on a Mac, by what the browser says of the system. */
export function onMac(): boolean {
  return globalThis.navigator.platform.startsWith('Mac');
}
