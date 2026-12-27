/** Gives the test page the fonts that every browser's page has, and that happy-dom leaves out. */
export function givePageFonts() {
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: Object.assign(new EventTarget(), { ready: Promise.resolve() }),
  });
}
