/** A window of its own that a test draws an editor in, as the app draws a tab in one. */
import { mediaQueryList } from '@magicians/config/vitest/media-query';
import { vi } from 'vitest';
import { FRAME } from './gliding-editor.ts';
import { REM, drawn, showIn } from './staged-editor.ts';
import type { Page } from './staged-editor.ts';

/** What a window's own observer of sizes watches, and what hears of it. */
interface Observing {
  seen: Set<Element>;
  tell: (entries: { target: Element }[]) => void;
}

/** The window of each page that a test opened. */
const views = new Map<EventTarget, EventTarget>();

/** Where happy-dom keeps the way of an event, under every kind of event. */
function eventRoot() {
  let root: Event = new Event('any');
  while (!Object.hasOwn(root, 'composedPath')) {
    root = Object.getPrototypeOf(root);
  }
  return root;
}
const EVENT = eventRoot();
const { value: pathOf }: { value?: (this: Event) => EventTarget[] } =
  Object.getOwnPropertyDescriptor(EVENT, 'composedPath')!;

/** The way of an event, which ends in its page's own window, where happy-dom goes on to the test's. */
function wayOf(this: Event) {
  const path = pathOf!.call(this);
  const at = path.findIndex((each) => views.has(each));
  return at === -1 ? path : [...path.slice(0, at + 1), views.get(path[at]!)!];
}

/** Opens a window, with frames, sizes, fonts and settings of its own. */
export function otherWindow({ less = false, rem = REM } = {}) {
  const page = document.implementation.createHTMLDocument('another window');
  const frames = new Map<number, FrameRequestCallback>();
  const observing = new Set<Observing>();
  let asked = 0;
  let now = 0;
  const view = Object.assign(new EventTarget(), {
    document: page,
    matchMedia: (query: string) => mediaQueryList(query, less),
    requestAnimationFrame(draw: FrameRequestCallback) {
      asked += 1;
      frames.set(asked, draw);
      return asked;
    },
    cancelAnimationFrame: (id: number) => frames.delete(id),
    setTimeout: (run: () => void, wait?: number) => globalThis.setTimeout(run, wait),
    getComputedStyle: (element: Element) =>
      element === page.documentElement
        ? { fontSize: `${rem}px` }
        : globalThis.getComputedStyle(element),
    ResizeObserver: class {
      readonly #its: Observing;
      constructor(tell: Observing['tell']) {
        this.#its = { seen: new Set(), tell };
        observing.add(this.#its);
      }
      observe(element: Element) {
        this.#its.seen.add(element);
      }
      unobserve(element: Element) {
        this.#its.seen.delete(element);
      }
      disconnect() {
        observing.delete(this.#its);
      }
    },
  });
  Object.defineProperty(page, 'defaultView', { value: view });
  Object.defineProperty(page, 'fonts', { value: new EventTarget() });
  views.set(page, view);
  vi.spyOn(EVENT, 'composedPath').mockImplementation(wayOf);
  return {
    page,
    /** The frames that wait to draw. */
    frames,
    /** Draws the next frame of the window. */
    async frame() {
      now += FRAME;
      const due = [...frames.values()];
      frames.clear();
      due.forEach((draw) => draw(now));
      await drawn();
    },
    /** Tells each observer of the window that what it watches has a size, as the window draws. */
    async sizes() {
      for (const { seen, tell } of observing) {
        for (const target of seen) {
          tell([{ target }]);
        }
      }
      await drawn();
    },
    /** What the observers of the window watch. */
    watched: () => [...observing].flatMap(({ seen }) => [...seen]),
    /** Shows the window, or hides it, as the person minimizes it. */
    isSeen(seen: boolean) {
      Object.defineProperty(page, 'visibilityState', {
        value: seen ? 'visible' : 'hidden',
        configurable: true,
      });
      page.dispatchEvent(new Event('visibilitychange'));
      return drawn();
    },
  };
}

/** Moves an editor to a window of its own. */
export async function moveToWindow(page: Page, more: { less?: boolean; rem?: number } = {}) {
  const other = otherWindow(more);
  await showIn(page, other.page);
  return other;
}

/**
 * Runs `act` as elements of another window's kinds would have it. An element that the browser makes
 * in that window is none of this one's `Element`s.
 */
export async function asForeign(act: () => unknown) {
  const real = { Node, Element, HTMLElement, HTMLInputElement };
  // No element is one of these, which keep what each kind gives, such as `Node`'s constants.
  vi.stubGlobal('Node', class extends Node {});
  vi.stubGlobal('Element', class extends Element {});
  vi.stubGlobal('HTMLElement', class extends HTMLElement {});
  vi.stubGlobal('HTMLInputElement', class extends HTMLInputElement {});
  try {
    act();
  } finally {
    // Only these go back: the page of the test has stand-ins of its own.
    for (const [kind, its] of Object.entries(real)) {
      vi.stubGlobal(kind, its);
    }
  }
  await drawn();
}
