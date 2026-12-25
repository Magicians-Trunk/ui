/**
 * The size of a desktop window's text. Each page of the window, its frame's and its panels', takes
 * a text scale on its root, which every rem follows. The page's zoom is Electron's own, so the zoom
 * and the text size never set the same thing.
 */
import { BASE_REM, ROOT_SCALE } from '../app/windowing/sizes.ts';

/** What the text size asks of a page of a window, which an Electron `WebContents` gives. */
export interface SizedPage {
  /** Calls `listener` each time the page moves to a new document. */
  on(event: 'did-navigate', listener: () => void): unknown;
  /** Calls `listener` each time a document of the page is there to draw. */
  on(event: 'dom-ready', listener: () => void): unknown;
  /** Puts a stylesheet in the document of now, without a wait for its load, and gives its key. */
  insertCSS(css: string): Promise<string>;
  /** Takes a stylesheet out of the document by its key. */
  removeInsertedCSS(key: string): Promise<void>;
}

/** What a page's text is sized by. */
interface Sizing {
  /** The scale of now, which the page's next document takes too. */
  scale: number;
  /** The key of the stylesheet that sizes the document of now, if one does. */
  sheet: Promise<string | undefined>;
}

const NO_SHEET = Promise.resolve(undefined);

const sizings = new WeakMap<SizedPage, Sizing>();

/** The scale itself, where it is one that a page can take. */
function checked(scale: number) {
  if (!Number.isFinite(scale) || scale <= 0) {
    throw new RangeError(`The text scale must be a finite number above 0, and it is ${scale}.`);
  }
  return scale;
}

/** Takes the stylesheet `before` out of the page, once the one in its place is there. */
async function replaced(page: SizedPage, { sheet }: Sizing, before: Sizing['sheet']) {
  await sheet;
  const key = await before;
  if (key !== undefined) {
    await page.removeInsertedCSS(key);
  }
}

/** Takes the failure of a page that goes away as it is sized, which has no text left to size. */
const gone = () => undefined;

/** Sizes the document of now. */
function setSize(page: SizedPage, sizing: Sizing) {
  const before = sizing.sheet;
  const size = `${ROOT_SCALE * sizing.scale * 100}%`;
  sizing.sheet =
    sizing.scale === 1
      ? NO_SHEET
      : page.insertCSS(`:root { font-size: ${size} !important; }`).catch(gone);
  void replaced(page, sizing, before).catch(gone);
}

/**
 * Sizes the text of `page`, a page that has this package's theme. `scale` is a share of the size
 * that the theme gives the page's root, such as 1.25. At 1, the page keeps that size. The page
 * takes the size now, and each time it loads, as soon as its document is there. It keeps the size
 * until a call gives it another. A scale that is not a finite number above 0 is a `RangeError`.
 */
export function sizeText(page: SizedPage, scale: number): void {
  const known = sizings.get(page);
  const sizing = known ?? { scale, sheet: NO_SHEET };
  sizing.scale = checked(scale);
  if (!known) {
    sizings.set(page, sizing);
    // A new document has none of the stylesheets of the one before it, and can use their keys again.
    page.on('did-navigate', () => (sizing.sheet = NO_SHEET));
    page.on('dom-ready', () => setSize(page, sizing));
  }
  setSize(page, sizing);
}

/**
 * The size of one rem, in pixels, in a page whose text `sizeText` sizes at `scale`. The windowing's
 * `pixels` takes it, so an app that places views by the pixel follows the text size too.
 */
export const remAt = (scale: number) => BASE_REM * ROOT_SCALE * checked(scale);
