/** The one press follower: a click or a carry, and every way a carry ends, once and cleanly. */
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { followPress } from './follow-press.ts';
import type { Point, PressHandlers } from './follow-press.ts';

/** A tab on the page, whose presses `followPress` follows, and what the handlers heard. */
function tabOnPage() {
  const tab = document.createElement('button');
  const capture = vi.fn<(id: number) => void>();
  tab.setPointerCapture = capture;
  document.body.append(tab);
  const heard: string[] = [];
  const handlers: PressHandlers = {
    start: ({ x, y }) => heard.push(`start ${x},${y}`),
    move: ({ x, y }) => heard.push(`move ${x},${y}`),
    drop: ({ x, y, screenX }) => heard.push(`drop ${x},${y} on screen ${screenX}`),
    cancel: () => heard.push('cancel'),
    click: () => heard.push('click'),
  };
  tab.addEventListener('pointerdown', (event) => followPress(event, handlers));
  const at = (type: string, x: number, y: number, button = 0) =>
    tab.dispatchEvent(
      new PointerEvent(type, { bubbles: true, button, clientX: x, clientY: y, screenX: x + 100 }),
    );
  /** A press that moves far enough to carry. */
  const carry = () => {
    at('pointerdown', 10, 10);
    at('pointermove', 40, 10);
  };
  return { tab, capture, heard, at, carry };
}
const carrying = () => document.documentElement.dataset.carrying !== undefined;
const movesOn = () => globalThis.dispatchEvent(new PointerEvent('pointermove'));

afterEach(() => {
  document.body.replaceChildren();
  movesOn();
  vi.unstubAllGlobals();
});

describe('followPress()', () => {
  it('is a click while the press moves less than a quarter rem, and captures the pointer', () => {
    const { heard, at, capture, tab } = tabOnPage();
    at('pointerdown', 10, 10);
    expect(capture).toHaveBeenCalled();
    at('pointermove', 12, 11);
    expect(carrying()).toBe(false);
    at('pointerup', 12, 11);
    expect(heard).toEqual(['click']);
    expect(tab.hasAttribute('data-carry-holder')).toBe(false);
  });

  it('carries past that, marks the page and the holder, and drops where it lets go', () => {
    const { heard, at, carry, tab } = tabOnPage();
    carry();
    expect(carrying()).toBe(true);
    expect(tab.hasAttribute('data-carry-holder')).toBe(true);
    const selecting = new Event('selectstart', { cancelable: true });
    document.dispatchEvent(selecting);
    expect(selecting.defaultPrevented).toBe(true);
    at('pointermove', 60, 20);
    at('pointerup', 70, 30);
    expect(heard).toEqual(['start 40,10', 'move 60,20', 'drop 70,30 on screen 170']);
    expect(tab.hasAttribute('data-carry-holder')).toBe(false);
  });

  it('carries a press made while a field has the focus, which it loses on the way', () => {
    const { heard, at } = tabOnPage();
    const field = document.body.appendChild(document.createElement('input'));
    field.focus();
    at('pointerdown', 10, 10);
    field.blur();
    at('pointermove', 40, 10);
    at('pointerup', 50, 10);
    expect(heard).toEqual(['start 40,10', 'drop 50,10 on screen 150']);
  });

  it('keeps the page marked until the pointer moves on, so nothing under the drop shows a tooltip', () => {
    const { at, carry } = tabOnPage();
    carry();
    at('pointerup', 40, 10);
    expect(carrying()).toBe(true);
    movesOn();
    expect(carrying()).toBe(false);
  });

  it.each([
    [
      'a cancelled pointer',
      (tab: HTMLElement) => tab.dispatchEvent(new PointerEvent('pointercancel')),
    ],
    [
      'a lost capture',
      (tab: HTMLElement) => tab.dispatchEvent(new PointerEvent('lostpointercapture')),
    ],
    [
      'a holder that leaves the page, whose lost capture the document hears',
      (tab: HTMLElement) => {
        tab.remove();
        document.dispatchEvent(new PointerEvent('lostpointercapture'));
      },
    ],
    ['a window that loses the focus', () => globalThis.dispatchEvent(new Event('blur'))],
    [
      'a page that hides',
      () => {
        Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
        Reflect.deleteProperty(document, 'visibilityState');
      },
    ],
  ])('ends a carry on %s, once, and hears nothing after', (_, end) => {
    const { heard, at, carry, tab } = tabOnPage();
    carry();
    end(tab);
    at('pointermove', 90, 90);
    at('pointerup', 90, 90);
    expect(heard).toEqual(['start 40,10', 'cancel']);
  });

  it("goes on as another pointer's capture ends elsewhere", () => {
    const { heard, at, carry } = tabOnPage();
    carry();
    const other = document.body.appendChild(document.createElement('div'));
    other.dispatchEvent(new PointerEvent('lostpointercapture', { bubbles: true }));
    document.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 7 }));
    at('pointerup', 50, 10);
    expect(heard).toEqual(['start 40,10', 'drop 50,10 on screen 150']);
  });

  it('measures a click’s reach in the rem of the page it follows', () => {
    // Another window's page, drawn at twice the rem of this one.
    const page = document.implementation.createHTMLDocument('another window');
    const view = Object.assign(new EventTarget(), {
      document: page,
      HTMLElement,
      getComputedStyle: () => ({ fontSize: '32px' }),
    });
    Object.defineProperty(page, 'defaultView', { value: view });
    const tab = page.body.appendChild(page.createElement('button'));
    tab.setPointerCapture = vi.fn<(id: number) => void>();
    const start = vi.fn<PressHandlers['start']>();
    tab.addEventListener('pointerdown', (event) =>
      followPress(event, { start, move() {}, drop() {}, cancel() {} }),
    );
    tab.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 10, clientY: 10 }));
    // Six pixels is past a quarter of the outer page's rem, but short of this page's.
    tab.dispatchEvent(new PointerEvent('pointermove', { clientX: 16, clientY: 10 }));
    expect(start).not.toHaveBeenCalled();
    tab.dispatchEvent(new PointerEvent('pointerup', { clientX: 16, clientY: 10 }));
  });

  it('goes on while the page shows again, and ends a click quietly on a cancel', () => {
    const { heard, at, carry, tab } = tabOnPage();
    carry();
    document.dispatchEvent(new Event('visibilitychange'));
    at('pointerup', 50, 10);
    expect(heard.at(-1)).toBe('drop 50,10 on screen 150');
    at('pointerdown', 10, 10);
    tab.dispatchEvent(new PointerEvent('pointercancel'));
    at('pointerup', 10, 10);
    expect(heard.filter((each) => each === 'click')).toEqual([]);
  });

  it('cancels a carry on Escape, which goes no further, and lets any other key through', () => {
    const { heard, at, carry } = tabOnPage();
    at('pointerdown', 10, 10);
    const early = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    globalThis.dispatchEvent(early);
    expect(early.defaultPrevented).toBe(false);
    at('pointerup', 10, 10);
    carry();
    const other = new KeyboardEvent('keydown', { key: 'a', cancelable: true });
    globalThis.dispatchEvent(other);
    expect(other.defaultPrevented).toBe(false);
    const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    globalThis.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(heard).toEqual(['click', 'start 40,10', 'cancel']);
  });

  it('follows no other button, and no press without an element to capture the pointer', () => {
    const { heard, at } = tabOnPage();
    at('pointerdown', 10, 10, 2);
    at('pointermove', 90, 90);
    at('pointerup', 90, 90);
    followPress(new PointerEvent('pointerdown', { button: 0 }), {
      start: () => heard.push('start'),
      move: () => heard.push('move'),
      drop: () => heard.push('drop'),
      cancel: () => heard.push('cancel'),
    });
    expect(heard).toEqual([]);
  });

  it('ends a click with no click handler quietly', () => {
    const tab = document.createElement('button');
    tab.setPointerCapture = vi.fn<(id: number) => void>();
    document.body.append(tab);
    const cancel = vi.fn<() => void>();
    tab.addEventListener('pointerdown', (event) =>
      followPress(event, {
        start: vi.fn<PressHandlers['start']>(),
        move: vi.fn<PressHandlers['move']>(),
        drop: vi.fn<PressHandlers['drop']>(),
        cancel,
      }),
    );
    tab.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 1, clientY: 1 }));
    tab.dispatchEvent(new PointerEvent('pointerup', { clientX: 1, clientY: 1 }));
    expect(cancel).not.toHaveBeenCalled();
  });
});

describe('followPress on what is not an element', () => {
  it('follows nothing on a page itself', () => {
    const start = vi.fn<(at: unknown) => void>();
    const pressed = (event: PointerEvent) =>
      followPress(event, { start, move() {}, drop() {}, cancel() {} });
    globalThis.addEventListener('pointerdown', pressed);
    globalThis.dispatchEvent(new PointerEvent('pointerdown', { button: 0 }));
    globalThis.removeEventListener('pointerdown', pressed);
    document.body.dispatchEvent(new PointerEvent('pointermove', { clientX: 90, clientY: 90 }));
    expect(start).not.toHaveBeenCalled();
  });
});

describe('followPress on an element with no window', () => {
  it('follows nothing', () => {
    const page = document.implementation.createHTMLDocument('none');
    const tab = page.body.appendChild(page.createElement('button'));
    const start = vi.fn<(at: unknown) => void>();
    tab.addEventListener('pointerdown', (event) =>
      followPress(event, { start, move() {}, drop() {}, cancel() {} }),
    );
    tab.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
    tab.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 90, clientY: 90 }));
    expect(start).not.toHaveBeenCalled();
  });
});

describe('followPress in another window of the app', () => {
  it('follows a press there on an element the opening page made, of its own kind', () => {
    // A window of the app's own has a page with its own kinds of element. The page that opened it
    // draws there with elements it makes itself, so they are of the opener's kind, not of theirs.
    const page = document.implementation.createHTMLDocument('a window of its own');
    const view = Object.assign(new EventTarget(), {
      document: page,
      HTMLElement: class extends EventTarget {},
      getComputedStyle: (element: Element) => globalThis.getComputedStyle(element),
    });
    Object.defineProperty(page, 'defaultView', { value: view });
    const tab = page.body.appendChild(document.createElement('button'));
    tab.setPointerCapture = vi.fn<(id: number) => void>();
    const heard: string[] = [];
    tab.addEventListener('pointerdown', (event) =>
      followPress(event, {
        start: ({ x }) => heard.push(`start ${x}`),
        move: ({ x }) => heard.push(`move ${x}`),
        drop: ({ x }) => heard.push(`drop ${x}`),
        cancel: () => heard.push('cancel'),
      }),
    );
    const at = (type: string, x: number) =>
      tab.dispatchEvent(
        new PointerEvent(type, { bubbles: true, button: 0, clientX: x, clientY: 1 }),
      );
    at('pointerdown', 1);
    at('pointermove', 40);
    at('pointermove', 60);
    at('pointerup', 80);
    expect(heard).toEqual(['start 40', 'move 60', 'drop 80']);
  });
});

const key = (type: string, altKey: boolean) =>
  window.dispatchEvent(new KeyboardEvent(type, { key: 'Alt', altKey }));

describe('followPress with the key that has a drop copy', () => {
  afterEach(() => vi.restoreAllMocks());

  it('says so as the key goes down and up, also while the pointer rests', () => {
    vi.spyOn(globalThis.navigator, 'platform', 'get').mockReturnValue('MacIntel');
    const tab = document.createElement('button');
    tab.setPointerCapture = () => {};
    document.body.append(tab);
    const copies: (true | undefined)[] = [];
    const heard = (at: Point) => copies.push(at.copies);
    tab.addEventListener('pointerdown', (event) =>
      followPress(event, { start: heard, move: heard, drop: heard, cancel() {} }),
    );
    const send = (type: string, x: number, altKey = false) =>
      tab.dispatchEvent(new PointerEvent(type, { clientX: x, altKey }));
    send('pointerdown', 0);
    key('keydown', true);
    send('pointermove', 100);
    key('keydown', true);
    key('keydown', true);
    key('keyup', false);
    send('pointerup', 100, true);
    expect(copies).toEqual([undefined, true, undefined, true]);
    tab.remove();
  });

  it('unmarks the page at the next press, where the pointer has not moved', () => {
    const tab = document.createElement('button');
    tab.setPointerCapture = () => {};
    document.body.append(tab);
    tab.addEventListener('pointerdown', (event) =>
      followPress(event, { start() {}, move() {}, drop() {}, cancel() {} }),
    );
    const send = (type: string, x: number) =>
      tab.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x }));
    send('pointerdown', 0);
    send('pointermove', 100);
    send('pointerup', 100);
    expect(document.documentElement.dataset.carrying).toBe('');
    send('pointerdown', 100);
    expect(document.documentElement.dataset.carrying).toBeUndefined();
    send('pointerup', 100);
    tab.remove();
  });
});
