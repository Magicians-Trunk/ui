/** Pinned tabs on a tab bar: their place, their pin, their sizes, and their own row. */
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { enableAutoUnmount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import MagiciansPanelTabs from './MagiciansPanelTabs.vue';
import type { PanelTab } from './panel-tabs.ts';
import { metrics } from './sizes.ts';
import { letterOf } from './tab-marks.ts';

enableAutoUnmount(afterEach);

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
afterEach(() => vi.unstubAllGlobals());

const tabs: PanelTab[] = [
  { id: 'plan', title: 'plan', says: 'Shows plan', pinned: true, closable: true },
  { id: 'log', title: 'Log', pinned: true, closable: true, symbol: 'i-lucide-history' },
  { id: 'one', title: 'One', closable: true },
  { id: 'two', title: 'Two', closable: true },
  { id: 'three', title: 'Three', closable: true },
];
const mountBar = (props: Record<string, unknown> = {}, slots = {}) =>
  mountSuspended(MagiciansPanelTabs, {
    props: { tabs, active: 'one', label: 'Editor', ...props },
    slots,
    attachTo: document.body,
  });
type Bar = Awaited<ReturnType<typeof mountBar>>;
const cellOf = (bar: Bar, id: string) => bar.get<HTMLElement>(`[data-panel-tab=${id}]`);
const tabOf = (bar: Bar, id: string) => cellOf(bar, id).get<HTMLElement>('[role=tab]');
const lists = (bar: Bar) =>
  bar
    .findAll('[role=tablist]')
    .map((list) => [
      list.attributes('aria-label'),
      ...list.findAll('[data-panel-tab]').map((tab) => tab.attributes('data-panel-tab')),
    ]);

describe('a pinned tab', () => {
  it('has a pin in place of its close button, which unpins it', async () => {
    const bar = await mountBar();
    expect(bar.find('[aria-label="Close plan"]').exists()).toBe(false);
    const pin = bar.get('[aria-label="Unpin plan"]');
    expect(pin.attributes('title')).toBe('Unpins plan');
    await pin.trigger('click');
    expect(bar.emitted('unpin')).toEqual([['plan']]);
    expect(bar.emitted('activate')).toBeUndefined();
  });

  it('leaves the focus where it is as the pin is pressed', async () => {
    const pin = (await mountBar()).get<HTMLElement>('[aria-label="Unpin Log"]');
    const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    pin.element.dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
  });

  it('stays open by Delete and a middle click, and is heard as pinned', async () => {
    const bar = await mountBar();
    await tabOf(bar, 'plan').trigger('keydown', { key: 'Delete' });
    await cellOf(bar, 'plan').trigger('auxclick', { button: 1 });
    expect(bar.emitted('close')).toBeUndefined();
    expect(tabOf(bar, 'plan').attributes('aria-description')).toBe('Pinned.');
    expect(tabOf(bar, 'one').attributes('aria-description')).toBe('Delete closes it.');
  });

  it('is as wide as the other tabs at first, and shows its name', async () => {
    const bar = await mountBar();
    expect(cellOf(bar, 'plan').element.style.width).toBe('');
    expect(cellOf(bar, 'plan').text()).toBe('plan');
    // Their part of a wide bar ends with them, so the next tab stands right after.
    const { maxWidth } = bar.get<HTMLElement>('[data-slot=pinned-tabs]').element.style;
    expect(maxWidth).toBe(`${2 * metrics.maxTab}rem`);
  });

  it('can be smaller, with a part of its name', async () => {
    const bar = await mountBar({ pinned: { size: 'shrink' } });
    expect(cellOf(bar, 'plan').element.style.width).toBe(`${metrics.shrunkTab}rem`);
    // The least width of the other tabs is more than this, and holds for them alone.
    expect(cellOf(bar, 'plan').element.style.minWidth).toBe('0');
    expect(cellOf(bar, 'one').element.style.minWidth).toBe('');
    expect(cellOf(bar, 'plan').text()).toBe('plan');
    expect(cellOf(bar, 'one').element.style.width).toBe('');
  });

  it('can be its symbol or its first letter alone, with its name in its tooltip', async () => {
    const bar = await mountBar({ pinned: { size: 'compact' } });
    expect(cellOf(bar, 'plan').element.style.width).toBe(`${metrics.compactTab}rem`);
    expect(cellOf(bar, 'plan').text()).toBe('P');
    expect(cellOf(bar, 'log').text()).toBe('');
    expect(cellOf(bar, 'log').find('[data-slot=tab-symbol]').exists()).toBe(true);
    expect(tabOf(bar, 'plan').attributes()).toMatchObject({
      'aria-label': 'plan',
      title: 'plan. Shows plan',
    });
    expect(bar.find('[aria-label="Unpin plan"]').exists()).toBe(false);
  });
});

describe('a row of their own', () => {
  const own = { pinned: { ownRow: true } };

  it('stands over the other tabs, while the bar has both kinds', async () => {
    const bar = await mountBar(own);
    expect(lists(bar)).toEqual([
      ['Editor, pinned', 'plan', 'log'],
      ['Editor', 'one', 'two', 'three'],
    ]);
    await bar.setProps({ tabs: tabs.slice(0, 2) });
    expect(lists(bar)).toEqual([['Editor', 'plan', 'log']]);
  });

  it('gives no row an id, which another bar of the page would have too', async () => {
    const bar = await mountBar(own);
    expect(bar.findAll('[data-slot=tab-row]').map((row) => row.attributes('id'))).toEqual([
      undefined,
      undefined,
    ]);
  });

  it('has a stop of its own for the Tab key, and the buttons of the bar on the other row', async () => {
    const bar = await mountBar({ ...own, canCollapse: true }, { add: () => 'Add' });
    const stops = bar.findAll('[role=tab][tabindex="0"]').map((tab) => tab.text());
    expect(stops).toEqual(['plan', 'One']);
    const [first, last] = bar.findAll('[data-slot=tab-row]');
    expect(first!.find('[data-slot=bar-buttons]').exists()).toBe(false);
    expect(last!.find('[data-slot=bar-buttons]').exists()).toBe(true);
    expect(last!.find('[data-slot=add-tab]').exists()).toBe(true);
  });

  it('gives a tab that a key moves to the other row its focus there', async () => {
    const bar = await mountBar({
      ...own,
      movable: true,
      onMove: (panel: string) =>
        void bar.setProps({
          tabs: tabs.map((tab) => (tab.id === panel ? { ...tab, pinned: true } : tab)),
        }),
    });
    tabOf(bar, 'one').element.focus();
    await tabOf(bar, 'one').trigger('keydown', { key: 'ArrowLeft', shiftKey: true });
    await nextTick();
    expect(bar.emitted('move')).toEqual([['one', 'log', 'before']]);
    expect(lists(bar)[0]).toEqual(['Editor, pinned', 'plan', 'log', 'one']);
    expect(document.activeElement).toBe(tabOf(bar, 'one').element);
  });
});

describe('the focus on a tab', () => {
  it('goes with the only pinned tab, whose row goes as a key moves it out', async () => {
    const plan: PanelTab = { id: 'plan', title: 'plan', pinned: true };
    const one: PanelTab = { id: 'one', title: 'One' };
    const bar = await mountBar({
      tabs: [plan, one],
      pinned: { ownRow: true },
      movable: true,
      onMove: () => void bar.setProps({ tabs: [one, { ...plan, pinned: false }] }),
    });
    tabOf(bar, 'plan').element.focus();
    await tabOf(bar, 'plan').trigger('keydown', { key: 'ArrowRight', shiftKey: true });
    await nextTick();
    expect(lists(bar)).toEqual([['Editor', 'one', 'plan']]);
    expect(document.activeElement).toBe(tabOf(bar, 'plan').element);
  });

  it('stays on it as Pin or Unpin draws it in another part of the bar', async () => {
    const bar = await mountBar();
    tabOf(bar, 'two').element.focus();
    await bar.setProps({
      tabs: tabs.map((tab) => (tab.id === 'two' ? { ...tab, pinned: true } : tab)),
    });
    expect(document.activeElement).toBe(tabOf(bar, 'two').element);
    await bar.setProps({ tabs });
    expect(document.activeElement).toBe(tabOf(bar, 'two').element);
  });

  it('goes to no other tab as its own closes', async () => {
    const bar = await mountBar();
    tabOf(bar, 'two').element.focus();
    await bar.setProps({ tabs: tabs.filter(({ id }) => id !== 'two') });
    expect(document.activeElement).toBe(document.body);
  });
});

it('stands for a name by its first letter, and for a blank name by nothing', () => {
  expect([' plan', '🌱 Seeds', ' '].map(letterOf)).toEqual(['P', '🌱', '']);
});

/** Gives an element the sizes that a page's layout would. */
function set(element: Element, sizes: Record<string, number>) {
  for (const [name, value] of Object.entries(sizes)) {
    Object.defineProperty(element, name, { value, configurable: true });
  }
}

describe('a bar that scrolls', () => {
  const WIDE = 120;
  /** Lays the tabs out, each `WIDE`, in a bar of `room` pixels. */
  async function laidIn(bar: Bar, room: number) {
    const list = bar.get<HTMLElement>('[role=tablist]').element;
    tabs.forEach(({ id }, at) =>
      set(cellOf(bar, id).element, { offsetLeft: at * WIDE, offsetWidth: WIDE }),
    );
    set(bar.get('[data-slot=pinned-tabs]').element, { offsetLeft: 0 });
    list.getBoundingClientRect = () => new DOMRect(0, 0, room, 0);
    set(list, { clientWidth: room, scrollWidth: tabs.length * WIDE });
    for (const told of watchers) {
      told();
    }
    await nextTick();
    return list;
  }

  it('keeps the pinned tabs in sight, and shows a tab beside them', async () => {
    const bar = await mountBar({ active: 'three' });
    const list = await laidIn(bar, 4 * WIDE);
    expect(bar.get('[data-slot=pinned-tabs]').classes()).toContain('sticky');
    expect(list.scrollLeft).toBe(WIDE);
    await bar.setProps({ active: 'one' });
    expect(list.scrollLeft).toBe(0);
    list.scrollLeft = WIDE;
    await bar.setProps({ active: 'plan' });
    expect(list.scrollLeft).toBe(WIDE);
  });

  it('lets them scroll where they leave no room for another tab', async () => {
    const bar = await mountBar({ active: 'three' });
    const list = await laidIn(bar, 2 * WIDE);
    expect(bar.get('[data-slot=pinned-tabs]').classes()).not.toContain('sticky');
    await bar.setProps({ active: 'plan' });
    expect(list.scrollLeft).toBe(0);
  });

  it('shows a pinned symbol alone beside a pinned document, which keeps its name', async () => {
    const bar = await mountBar();
    const log = cellOf(bar, 'log').get('[data-slot=tab-name]').element;
    set(log, { scrollWidth: 90 });
    await laidIn(bar, 5 * WIDE);
    expect(cellOf(bar, 'log').find('[data-slot=tab-name]').exists()).toBe(false);
    expect(cellOf(bar, 'plan').get('[data-slot=tab-name]').text()).toBe('plan');
    expect(bar.get<HTMLElement>('[data-slot=pinned-tabs]').element.style.minWidth).toBe(
      `${metrics.minNamedTab + metrics.minTab}rem`,
    );
  });

  it('counts a small pinned tab by its own width, as the names need theirs', async () => {
    const symbols = tabs.map((tab) => ({ ...tab, symbol: 'i-lucide-file' }));
    const bar = await mountBar({ tabs: symbols, pinned: { size: 'shrink' } });
    const names = () => bar.findAll('[data-slot=tab-name]').length;
    expect(names()).toBe(5);
    const one = cellOf(bar, 'one').get('[data-slot=tab-name]').element;
    Object.defineProperty(one, 'scrollWidth', { value: 90, configurable: true });
    await laidIn(bar, 5 * WIDE);
    expect(names()).toBe(0);
    await laidIn(bar, 5 * WIDE + 89);
    expect(names()).toBe(5);
  });
});
