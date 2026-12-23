import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { flushPromises } from '@vue/test-utils';
import { compileStyle } from 'vue/compiler-sfc';
import { describe, expect, it } from 'vite-plus/test';
import { BASE_REM, ROOT_SCALE } from '../app/windowing/sizes.ts';
import { remAt, sizeText } from './text-size.ts';
import type { SizedPage } from './text-size.ts';

/** The rule that sizes a page's root at a scale. */
const rootAt = (scale: number) => `:root { font-size: ${ROOT_SCALE * scale * 100}% !important; }`;

/** A stylesheet that something else puts in each document of a page. */
const OTHER = 'a { color: green; }';

/**
 * A page of a window, as Electron gives it. A script waits until the page stops loading. A
 * stylesheet goes in the document of now at once, and its key comes later. Each document counts its
 * keys from the start, as one in a new process does.
 */
function windowPage() {
  const events = new EventEmitter();
  let sheets = new Map<string, string>();
  let count = 0;
  const state = { gone: false };
  const insert = (css: string) => {
    count += 1;
    sheets.set(String(count), css);
    return String(count);
  };
  const here = () => {
    if (state.gone) {
      throw new Error('Object has been destroyed');
    }
  };
  const page: SizedPage = {
    on: (event: string, listener: () => void) => events.on(event, listener),
    insertCSS: async (css) => {
      here();
      return insert(css);
    },
    removeInsertedCSS: async (key) => {
      here();
      sheets.delete(key);
    },
  };
  return {
    state,
    page,
    /** The sizes that the document's stylesheets give its root. */
    sizes: () => [...sheets.values()].filter((css) => css !== OTHER),
    /** What else the document holds. */
    others: () => [...sheets.values()].filter((css) => css === OTHER),
    /** Moves the page to a new document, which still loads. */
    navigate: () => {
      sheets = new Map();
      count = 0;
      insert(OTHER);
      events.emit('did-navigate');
    },
    /** The new document is there to draw, while the rest of the page still loads. */
    ready: () => events.emit('dom-ready'),
    listeners: () => events.eventNames().map((name) => events.listenerCount(name)),
  };
}

/** What the stylesheet's reader needs of a declaration. */
interface RootSize {
  parent: { selector?: string };
  prop: string;
  value: string;
}

/** The size that the theme's stylesheet gives the root of a page. */
function themeRoot() {
  const sizes: string[] = [];
  const filename = join(import.meta.dirname, '../app/theme/main.css');
  compileStyle({
    filename,
    id: 'root',
    source: readFileSync(filename, 'utf8'),
    postcssPlugins: [
      {
        postcssPlugin: 'root',
        Declaration({ parent, prop, value }: RootSize) {
          if (parent.selector === 'html' && prop === 'font-size') {
            sizes.push(value);
          }
        },
      },
    ],
  });
  return sizes;
}

describe("the size of a window's text", () => {
  it("scales the size that the theme gives a page's root, and sets nothing else", () => {
    const { page, sizes } = windowPage();
    sizeText(page, 1.25);
    expect(sizes()).toEqual([rootAt(1.25)]);
  });

  it('leaves a page its own root size at a scale of 1', async () => {
    const { page, sizes } = windowPage();
    sizeText(page, 1);
    expect(sizes()).toEqual([]);
    sizeText(page, 0.875);
    expect(sizes()).toEqual([rootAt(0.875)]);
    sizeText(page, 1);
    await flushPromises();
    expect(sizes()).toEqual([]);
  });

  it('keeps one size on the page, the last it was given', async () => {
    const { page, sizes } = windowPage();
    sizeText(page, 1.25);
    sizeText(page, 1.5);
    sizeText(page, 0.875);
    await flushPromises();
    expect(sizes()).toEqual([rootAt(0.875)]);
  });

  it('is on a page as soon as its document is there, before the page stops loading', async () => {
    const { listeners, navigate, page, ready, sizes } = windowPage();
    sizeText(page, 1.25);
    sizeText(page, 0.875);
    await flushPromises();
    navigate();
    expect(sizes()).toEqual([]);
    ready();
    expect(sizes()).toEqual([rootAt(0.875)]);
    expect(listeners()).toEqual([1, 1]);
  });

  it("goes back to the page's own size after one given while the page loads", async () => {
    const { navigate, page, ready, sizes } = windowPage();
    sizeText(page, 1.25);
    await flushPromises();
    navigate();
    sizeText(page, 1.5);
    ready();
    sizeText(page, 1);
    await flushPromises();
    expect(sizes()).toEqual([]);
  });

  it('takes nothing else off a page that loads again', async () => {
    const { navigate, others, page, ready, sizes } = windowPage();
    sizeText(page, 1.25);
    await flushPromises();
    navigate();
    ready();
    await flushPromises();
    expect(sizes()).toEqual([rootAt(1.25)]);
    expect(others()).toEqual([OTHER]);
  });

  it('keeps the scale of each page apart', () => {
    const [frame, panel] = [windowPage(), windowPage()];
    sizeText(frame.page, 1.25);
    sizeText(panel.page, 1);
    for (const each of [frame, panel]) {
      each.navigate();
      each.ready();
    }
    expect(frame.sizes()).toEqual([rootAt(1.25)]);
    expect(panel.sizes()).toEqual([]);
  });

  it('takes no notice of a page that went away', async () => {
    const { page, sizes, state } = windowPage();
    sizeText(page, 1.5);
    state.gone = true;
    sizeText(page, 1.25);
    await flushPromises();
    expect(sizes()).toEqual([rootAt(1.5)]);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('refuses a scale of %d', (scale) => {
    const { listeners, page, sizes } = windowPage();
    const refusal = `The text scale must be a finite number above 0, and it is ${scale}.`;
    expect(() => sizeText(page, scale)).toThrow(new RangeError(refusal));
    expect(() => remAt(scale)).toThrow(new RangeError(refusal));
    expect(sizes()).toEqual([]);
    expect(listeners()).toEqual([]);
  });
});

describe('a rem at a scale', () => {
  it("is the theme's root size, in pixels, times the scale", () => {
    expect(remAt(1)).toBe(BASE_REM * ROOT_SCALE);
    expect(remAt(1.25)).toBe(BASE_REM * ROOT_SCALE * 1.25);
  });

  it("starts from the size that the theme's stylesheet sets", () => {
    expect(themeRoot()).toEqual([`${ROOT_SCALE * 100}%`]);
  });
});
