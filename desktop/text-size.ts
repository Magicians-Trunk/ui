/**
 * The size of a desktop window's text. Each page of the window, its frame's and its panels', takes
 * a text scale on its root, which every rem follows. The page's zoom is Electron's own, so the zoom
 * and the text size never set the same thing.
 */
import { BASE_REM, ROOT_SCALE } from '../app/windowing/sizes.ts';

/** What the text size asks of a page of a window, which an Electron `WebContents` gives. */
export interface SizedPage {
  /** Calls `listener` each time the page loads. */
  on(event: 'dom-ready', listener: () => void): unknown;
  /** Runs `scripts` in the page, apart from the page's own code. */
  executeJavaScriptInIsolatedWorld(world: number, scripts: { code: string }[]): Promise<unknown>;
}

/** The isolated world that the size is set from, away from the page's own code. */
const WORLD = 1138;

/** The scale that each page has now, which its next load takes too. */
const scales = new WeakMap<SizedPage, number>();

function setSize(page: SizedPage) {
  const scale = scales.get(page)!;
  const style = 'document.documentElement.style';
  const code =
    scale === 1
      ? `${style}.removeProperty('font-size')`
      : `${style}.setProperty('font-size', '${ROOT_SCALE * scale * 100}%', 'important')`;
  // A page that goes away as it is sized has no text left to size.
  void page.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]).catch(() => undefined);
}

/**
 * Sizes the text of `page`, a page that has this package's theme. `scale` is a share of the size
 * that the theme gives the page's root, such as 1.25. At 1, the page keeps that size. The page
 * takes the size now and each time it loads, until a call gives it another.
 */
export function sizeText(page: SizedPage, scale: number): void {
  const isNew = !scales.has(page);
  scales.set(page, scale);
  if (isNew) {
    page.on('dom-ready', () => setSize(page));
  }
  setSize(page);
}

/**
 * The size of one rem, in pixels, in a page whose text `sizeText` sizes at `scale`. The windowing's
 * `pixels` takes it, so an app that places views by the pixel follows the text size too.
 */
export const remAt = (scale: number) => BASE_REM * ROOT_SCALE * scale;
