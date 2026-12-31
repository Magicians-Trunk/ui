/** The list of a tab bar's tabs, and the scroll that brings a tab into sight. */
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { enableAutoUnmount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import MagiciansPanelTabs from './MagiciansPanelTabs.vue';
import type { PanelTab } from './panel-tabs.ts';
import { BASE_REM, metrics } from './sizes.ts';

enableAutoUnmount(afterEach);

/** What each strip's size watchers are told, as the strip changes size. */
const watchers = new Set<() => void>();
beforeEach(() => {
  watchers.clear();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private told: () => void) {}
      observe() {
        watchers.add(this.told);
      }
      unobserve() {}
      disconnect() {
        watchers.delete(this.told);
      }
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/**
 * The least width of a tab, as the page draws it, the width of the list's button, how far the
 * button lies over the strip, and so the room that it takes from the strip.
 */
const TAB = 50;
const BUTTON = 30;
const OVERLAP = 1;
const TAKEN = BUTTON - OVERLAP;

const REFUSED = 'Diff compares versions from git, which only the desktop app reads.';
const tabs: PanelTab[] = [
  { id: 'one', title: 'Chapter One', says: 'Shows the first chapter' },
  { id: 'two', title: 'It was dark', untitled: true },
  { id: 'three', title: 'Notes', preview: true, symbol: 'i-lucide-notebook' },
  { id: 'four', title: 'Diff', refused: REFUSED },
  { id: 'five', title: 'example.com', icon: { name: 'i-lucide-shield', label: 'Sandboxed' } },
];

type Bar = Awaited<ReturnType<typeof mountBar>>;
const mountBar = (props: Record<string, unknown> = {}) =>
  mountSuspended(MagiciansPanelTabs, {
    props: { tabs, active: 'one', label: 'Editor', ...props },
    attachTo: document.body,
  });
const listOf = (bar: Bar) => bar.get<HTMLElement>('[role=tablist]').element;
const moreIn = (bar: Bar) => bar.find<HTMLElement>('[aria-label="Open tabs"]');

/** Gives an element the sizes that a page's layout would. */
function laid(element: Element, sizes: Record<string, number>) {
  for (const [name, value] of Object.entries(sizes)) {
    Object.defineProperty(element, name, { value, configurable: true });
  }
}

/** Puts an element from `x` along the page, `width` wide. */
function placed(element: Element, x: number, width: number) {
  element.getBoundingClientRect = () => new DOMRect(x, 0, width, 0);
}

/**
 * Lays the bar's tabs out in `room` pixels, which the button takes its own part of. It draws the
 * bar again each time that the button comes or goes, `rounds` times at most.
 */
async function laidIn(bar: Bar, room: number, rounds = 2) {
  const list = listOf(bar);
  const draw = () => {
    const cells = [...list.querySelectorAll('[data-panel-tab]')];
    const button = bar.element.querySelector('[data-slot=tabs-list]');
    const width = button ? room - TAKEN : room;
    cells.forEach((cell, at) => laid(cell, { offsetLeft: at * TAB, offsetWidth: TAB }));
    if (button) {
      laid(button, { offsetWidth: BUTTON });
      placed(button, width - OVERLAP, BUTTON);
    }
    placed(list, 0, width);
    const clientWidth = Math.round(width);
    laid(list, { clientWidth, scrollWidth: Math.max(clientWidth, cells.length * TAB) });
  };
  const shows: boolean[] = [];
  for (let round = 0; round < rounds; round += 1) {
    draw();
    for (const told of watchers) {
      told();
    }
    await nextTick();
    shows.push(moreIn(bar).exists());
  }
  return shows;
}

/** Opens the list, whose menu draws on timers of its own. */
async function opened(bar: Bar) {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
  const button = moreIn(bar).element;
  button.focus();
  button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await vi.advanceTimersByTimeAsync(100);
  return [...document.body.querySelectorAll<HTMLElement>('[role=menuitem]')];
}

describe('the list of the open tabs', () => {
  it('has its button only while the tabs do not fit the bar', async () => {
    const bar = await mountBar();
    await laidIn(bar, tabs.length * TAB);
    expect(moreIn(bar).exists()).toBe(false);
    await laidIn(bar, tabs.length * TAB - 10);
    expect(moreIn(bar).attributes()).toMatchObject({
      title: 'Lists every open tab of this group',
      'aria-haspopup': 'menu',
    });
    // The button is past the tabs, so the list of tabs holds only tabs.
    expect(listOf(bar).contains(moreIn(bar).element)).toBe(false);
    // The room that the button takes doesn't count against the tabs.
    await laidIn(bar, tabs.length * TAB);
    expect(moreIn(bar).exists()).toBe(false);
  });

  it.each([-3, -2, -1, 0, 1, 2, 3])(
    'comes or goes once, and then stays, where the bar is %d pixels wider than its tabs',
    async (wider) => {
      const room = tabs.length * TAB + wider;
      // A pixel short counts as a fit, for rounding.
      const shows = wider < -1;
      const bar = await mountBar();
      for (const from of [room + TAB, room - TAB]) {
        await laidIn(bar, from);
        expect(await laidIn(bar, room, 6)).toEqual(Array.from({ length: 6 }, () => shows));
      }
    },
  );

  it('stays as it is where a zoomed page draws the bar a part of a pixel apart', async () => {
    const bar = await mountBar();
    const edge = tabs.length * TAB - 1.5;
    await laidIn(bar, edge - TAB);
    expect(await laidIn(bar, edge + 0.2)).toEqual([true, true]);
    await laidIn(bar, edge + TAB);
    expect(await laidIn(bar, edge - 0.2)).toEqual([false, false]);
  });

  it('has the name and the tooltip that the app gives it', async () => {
    const bar = await mountBar({ list: { label: 'All modes', says: 'Lists every mode' } });
    await laidIn(bar, tabs.length * TAB - 10);
    expect(moreIn(bar).exists()).toBe(false);
    expect(bar.get('[aria-label="All modes"]').attributes('title')).toBe('Lists every mode');
  });

  it('comes and goes as tabs open and close', async () => {
    const bar = await mountBar({ tabs: tabs.slice(0, 2) });
    await laidIn(bar, 3 * TAB);
    expect(moreIn(bar).exists()).toBe(false);
    laid(listOf(bar), { scrollWidth: tabs.length * TAB });
    await bar.setProps({ tabs });
    await nextTick();
    expect(moreIn(bar).exists()).toBe(true);
  });

  it('lists every tab, by its name, with the one that shows as the current one', async () => {
    const bar = await mountBar();
    await laidIn(bar, 2 * TAB);
    const items = await opened(bar);
    expect(items.map((item) => item.textContent?.trim())).toEqual(tabs.map(({ title }) => title));
    expect(items.map((item) => item.getAttribute('aria-current'))).toEqual([
      'true',
      null,
      null,
      null,
      null,
    ]);
    expect(items[0]!.title).toBe('Shows the first chapter');
    expect(items[1]!.title).toBe('Shows It was dark');
  });

  it('says of a tab what the tab says of itself', async () => {
    const bar = await mountBar();
    await laidIn(bar, 2 * TAB);
    const heard = (await opened(bar)).map((item) => item.getAttribute('aria-description'));
    expect(heard).toEqual([null, 'No title.', 'Preview.', REFUSED, 'Sandboxed.']);
  });

  it('marks a preview with an eye, unless the tab has an icon of its own', async () => {
    const bar = await mountBar({
      tabs: [...tabs, { id: 'six', title: 'Outline', preview: true }],
    });
    await laidIn(bar, 2 * TAB);
    const icons = (await opened(bar)).map((item) => item.querySelector('.iconify')?.className);
    expect(icons[0]).toBeUndefined();
    expect(icons[2]).toContain('notebook');
    expect(icons[5]).toContain('eye');
  });

  it('shows the tab that the person chooses, and scrolls the bar to it', async () => {
    const bar = await mountBar();
    await laidIn(bar, 2 * TAB);
    const items = await opened(bar);
    items[4]!.click();
    await vi.advanceTimersByTimeAsync(100);
    expect(bar.emitted('activate')).toEqual([['five']]);
    expect(listOf(bar).scrollLeft).toBe(5 * TAB - (2 * TAB - TAKEN));
  });

  it('scrolls back to the tab that shows already', async () => {
    const bar = await mountBar();
    await laidIn(bar, 2 * TAB);
    listOf(bar).scrollLeft = 3 * TAB;
    const items = await opened(bar);
    items[0]!.click();
    await vi.advanceTimersByTimeAsync(100);
    expect(listOf(bar).scrollLeft).toBe(0);
  });

  it('does nothing for a tab that cannot show now, whose reason is its tooltip', async () => {
    const bar = await mountBar();
    await laidIn(bar, 2 * TAB);
    const diff = (await opened(bar))[3]!;
    expect(diff.title).toBe(REFUSED);
    expect(diff.getAttribute('aria-disabled')).toBe('true');
    diff.click();
    await vi.advanceTimersByTimeAsync(100);
    expect(bar.emitted('activate')).toBeUndefined();
    // The list stays open, for another choice.
    expect(document.body.querySelector('[role=menu]')).not.toBeNull();
  });
});

describe('the tab that shows', () => {
  it('scrolls into sight when the app shows it', async () => {
    const bar = await mountBar();
    await laidIn(bar, 2 * TAB);
    await bar.setProps({ active: 'three' });
    expect(listOf(bar).scrollLeft).toBe(3 * TAB - (2 * TAB - TAKEN));
    await bar.setProps({ active: null });
    expect(listOf(bar).scrollLeft).toBe(3 * TAB - (2 * TAB - TAKEN));
    await bar.setProps({ active: 'two' });
    expect(listOf(bar).scrollLeft).toBe(TAB);
  });

  it('leaves the bar still while it is in sight', async () => {
    const bar = await mountBar();
    await laidIn(bar, 4 * TAB);
    await bar.setProps({ active: 'two' });
    expect(listOf(bar).scrollLeft).toBe(0);
  });

  it('stays in sight as a full bar gets narrower', async () => {
    const bar = await mountBar({ active: 'two' });
    await laidIn(bar, 3 * TAB);
    expect(listOf(bar).scrollLeft).toBe(0);
    await laidIn(bar, 2 * TAB);
    expect(listOf(bar).scrollLeft).toBe(2 * TAB - (2 * TAB - TAKEN));
  });

  it('scrolls into sight whatever its id holds', async () => {
    const id = String.raw`notes\chapter one`;
    const bar = await mountBar({ tabs: [...tabs, { id, title: 'Hello' }] });
    await laidIn(bar, 2 * TAB);
    await bar.setProps({ active: id });
    expect(listOf(bar).scrollLeft).toBe(6 * TAB - (2 * TAB - TAKEN));
  });
});

/** Where the pointer presses, and how far it moves before it counts as moved on. */
const AT = 60;
const REACH = metrics.carryAfter * BASE_REM;
const point = (clientX: number) => ({ clientX, clientY: 10, button: 0, bubbles: true });

/** A bar whose app shows each tab that a press asks for. */
async function pressable(room: number) {
  const bar = await mountBar({
    tabs: tabs.map((tab) => ({ ...tab, refused: undefined, closable: true })),
  });
  await laidIn(bar, room);
  return bar;
}

/** Presses the tab of a panel at a point along the page, as the pointer does. */
async function press(bar: Bar, panel: string, x = AT) {
  const tab = bar.get(`[data-panel-tab=${panel}] [role=tab]`).element;
  tab.dispatchEvent(new PointerEvent('pointerdown', point(x)));
  tab.dispatchEvent(new MouseEvent('mousedown', point(x)));
  await bar.setProps({ active: panel });
}
/** Clicks what closes a tab, at a point along the page. */
function clickClose(bar: Bar, panel: string, x = AT) {
  const button = bar.get(`[aria-label="Close ${panel}"]`).element;
  button.dispatchEvent(new PointerEvent('pointerdown', point(x)));
  button.dispatchEvent(new MouseEvent('click', { ...point(x), detail: 2 }));
  button.dispatchEvent(new MouseEvent('dblclick', point(x)));
}

describe('a press on a tab that the bar cuts off', () => {
  it('closes nothing by the clicks that follow where the tab came under the pointer', async () => {
    const bar = await pressable(2 * TAB);
    await press(bar, 'two');
    expect(listOf(bar).scrollLeft).toBeGreaterThan(0);
    clickClose(bar, 'It was dark');
    clickClose(bar, 'It was dark', AT + REACH / 2);
    expect(bar.emitted('close')).toBeUndefined();
    expect(bar.emitted('keep')).toBeUndefined();
  });

  it('keeps a preview by the double click, as on any other preview tab', async () => {
    const bar = await pressable(2 * TAB);
    await press(bar, 'three');
    clickClose(bar, 'Notes');
    expect(bar.emitted('close')).toBeUndefined();
    expect(bar.emitted('keep')).toEqual([['three']]);
  });

  it('closes the tab again once the pointer has moved on', async () => {
    const bar = await pressable(2 * TAB);
    await press(bar, 'three');
    const move = (x: number) =>
      listOf(bar).dispatchEvent(new PointerEvent('pointermove', point(x)));
    move(AT + REACH / 2);
    clickClose(bar, 'Notes');
    expect(bar.emitted('close')).toBeUndefined();
    move(AT + 2 * REACH);
    clickClose(bar, 'Notes');
    expect(bar.emitted('close')).toEqual([['three']]);
  });

  it('closes by the next click where nothing scrolled', async () => {
    const bar = await pressable(tabs.length * TAB);
    await press(bar, 'three');
    clickClose(bar, 'Notes');
    expect(bar.emitted('close')).toEqual([['three']]);
    expect(bar.emitted('keep')).toBeUndefined();
  });
});

describe('a list of tabs of the app', () => {
  it('is asked for by the button, with where to show it, in place of the menu', async () => {
    const bar = await mountBar({ ownList: true });
    await laidIn(bar, 2 * TAB);
    const button = moreIn(bar);
    expect(button.attributes()).toMatchObject({
      title: 'Lists every open tab of this group',
      'aria-haspopup': 'menu',
    });
    button.element.getBoundingClientRect = () => new DOMRect(70, 4, 24, 20);
    await button.trigger('click');
    expect(bar.emitted('list')).toEqual([[{ x: 70, y: 24 }]]);
    expect(document.body.querySelector('[role=menu]')).toBeNull();
  });

  it('scrolls the bar to its choice, also where that tab shows already', async () => {
    const bar = await mountBar({ ownList: true });
    await laidIn(bar, 2 * TAB);
    listOf(bar).scrollLeft = 3 * TAB;
    bar.vm.scrollTo('one');
    expect(listOf(bar).scrollLeft).toBe(0);
  });
});

it('measures nothing once its window has closed', async () => {
  const bar = await mountBar();
  // A page loses its window as that closes.
  document.implementation.createHTMLDocument().body.append(bar.element);
  await bar.setProps({ tabs: tabs.slice(1) });
  expect(bar.findAll('[role=tab]')).toHaveLength(tabs.length - 1);
});
