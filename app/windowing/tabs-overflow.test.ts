/** The list of a tab bar's tabs, and the scroll that brings a tab into sight. */
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { enableAutoUnmount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import MagiciansPanelTabs from './MagiciansPanelTabs.vue';
import type { PanelTab } from './panel-tabs.ts';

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

/** The least width of a tab, as the page draws it, and the width of the list's button. */
const TAB = 50;
const BUTTON = 30;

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

/** Lays the bar's tabs out in `room` pixels, which the button takes its own part of. */
async function laidIn(bar: Bar, room: number) {
  const list = listOf(bar);
  const draw = () => {
    const cells = [...list.querySelectorAll('[data-panel-tab]')];
    const button = bar.element.querySelector('[data-slot=tabs-list]');
    const width = button ? room - BUTTON : room;
    cells.forEach((cell, at) => laid(cell, { offsetLeft: at * TAB, offsetWidth: TAB }));
    if (button) {
      laid(button, { offsetWidth: BUTTON });
    }
    laid(list, { clientWidth: width, scrollWidth: Math.max(width, cells.length * TAB) });
  };
  draw();
  for (const told of watchers) {
    told();
  }
  await nextTick();
  draw();
  for (const told of watchers) {
    told();
  }
  await nextTick();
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
    expect(listOf(bar).scrollLeft).toBe(5 * TAB - (2 * TAB - BUTTON));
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
    expect(listOf(bar).scrollLeft).toBe(3 * TAB - (2 * TAB - BUTTON));
    await bar.setProps({ active: null });
    expect(listOf(bar).scrollLeft).toBe(3 * TAB - (2 * TAB - BUTTON));
    await bar.setProps({ active: 'two' });
    expect(listOf(bar).scrollLeft).toBe(TAB);
  });

  it('leaves the bar still while it is in sight', async () => {
    const bar = await mountBar();
    await laidIn(bar, 4 * TAB);
    await bar.setProps({ active: 'two' });
    expect(listOf(bar).scrollLeft).toBe(0);
  });
});
