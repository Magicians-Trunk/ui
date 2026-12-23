import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { compileStyle } from 'vue/compiler-sfc';
import { describe, expect, it } from 'vite-plus/test';
import { BASE_REM, ROOT_SCALE } from '../app/windowing/sizes.ts';
import { remAt, sizeText } from './text-size.ts';

/** A page of a window, whose root takes the inline style that a script gives it. */
function windowPage() {
  const events = new EventEmitter();
  const root = new Map<string, string>();
  const state = { gone: false };
  const documentElement = {
    style: {
      setProperty: (name: string, value: string, priority: string) =>
        root.set(name, `${value} !${priority}`),
      removeProperty: (name: string) => root.delete(name),
    },
  };
  return {
    state,
    page: {
      on: (event: 'dom-ready', listener: () => void) => events.on(event, listener),
      executeJavaScriptInIsolatedWorld: async (_world: number, scripts: { code: string }[]) => {
        if (state.gone) {
          throw new Error('Object has been destroyed');
        }
        for (const { code } of scripts) {
          runInNewContext(code, { document: { documentElement } });
        }
      },
    },
    /** What the root's own style sets, by name. */
    set: () => Object.fromEntries(root),
    /** Loads the page again, with a new root. */
    load: () => {
      root.clear();
      events.emit('dom-ready');
    },
    listeners: () => events.listenerCount('dom-ready'),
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
    const { page, set } = windowPage();
    sizeText(page, 1.25);
    expect(set()).toEqual({ 'font-size': `${ROOT_SCALE * 1.25 * 100}% !important` });
  });

  it('leaves a page its own root size at a scale of 1', () => {
    const { page, set } = windowPage();
    sizeText(page, 1);
    expect(set()).toEqual({});
    sizeText(page, 0.875);
    expect(set()).not.toEqual({});
    sizeText(page, 1);
    expect(set()).toEqual({});
  });

  it('goes on a page again each time it loads, at the last scale it was given', () => {
    const { listeners, load, page, set } = windowPage();
    sizeText(page, 1.25);
    sizeText(page, 0.875);
    load();
    expect(set()).toEqual({ 'font-size': `${ROOT_SCALE * 0.875 * 100}% !important` });
    expect(listeners()).toBe(1);
  });

  it('keeps the scale of each page apart', () => {
    const [frame, panel] = [windowPage(), windowPage()];
    sizeText(frame.page, 1.25);
    sizeText(panel.page, 1);
    frame.load();
    panel.load();
    expect(frame.set()).toHaveProperty('font-size');
    expect(panel.set()).toEqual({});
  });

  it('takes no notice of a page that went away', async () => {
    const { page, set, state } = windowPage();
    state.gone = true;
    sizeText(page, 1.25);
    await Promise.resolve();
    expect(set()).toEqual({});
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
