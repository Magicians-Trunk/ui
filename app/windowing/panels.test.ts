import { mountSuspended } from '@nuxt/test-utils/runtime';
import { nextTick } from 'vue';
import { enableAutoUnmount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import MagiciansPanelGutter from './MagiciansPanelGutter.vue';
import MagiciansPanelStrip from './MagiciansPanelStrip.vue';
import { ACTIVE_BAR, MUTED_BAR } from './tab-marks.ts';
import MagiciansPanelTabs from './MagiciansPanelTabs.vue';
import { ICON_DISABLED_LOOK } from '../theme/disabled-look.ts';
import { keyedEdge, placed, pressEdge } from './press.ts';
import { computeRects } from './layout-rects.ts';
import { createLayout } from './layout.ts';
import { BASE_REM, metrics } from './sizes.ts';
import { leastTabOf } from './panel-tabs.ts';
import type { PanelTab } from './panel-tabs.ts';

// Each strip listens on the page, so nothing a test mounts outlives it, even when it fails.
enableAutoUnmount(afterEach);

const tabs: PanelTab[] = [
  { id: 'details', title: 'Inspector', says: "Shows the document's details", tabId: 't-details' },
  { id: 'history', title: 'History', panelId: 'p-history' },
];
/** The greyed-out look of a control that the person can't use now, class by class. */
const GREYED = ICON_DISABLED_LOOK.split(' ');

const mountTabs = (props: Record<string, unknown> = {}) =>
  mountSuspended(MagiciansPanelTabs, {
    props: { tabs, active: 'details', label: 'Inspector', ...props },
    attachTo: document.body,
  });
const tabOf = (wrapper: Awaited<ReturnType<typeof mountTabs>>, name: string) =>
  wrapper.findAll('[role=tab]').find((tab) => tab.text() === name)!;
function key(wrapper: Awaited<ReturnType<typeof mountTabs>>, name: string, pressed: string) {
  const event = new KeyboardEvent('keydown', { key: pressed, bubbles: true, cancelable: true });
  tabOf(wrapper, name).element.dispatchEvent(event);
  return event;
}

describe("MagiciansPanelTabs' widths", () => {
  it.each([
    { bar: 'names', least: metrics.minNamedTab, symbol: undefined },
    { bar: 'symbols', least: metrics.minTab, symbol: 'i-lucide-info' },
  ])('are at least the same in the bar and in the layout, for $bar', async ({ least, symbol }) => {
    const full = Array.from({ length: 40 }, (_, at) => ({ id: `t${at}`, title: 'Tab', symbol }));
    const wrapper = await mountTabs({ tabs: full, active: 't0' });
    const drawn = wrapper.get<HTMLElement>('[data-panel-tab]').element.style;
    expect(drawn.getPropertyValue('--tab-least')).toBe(`${least}rem`);
    const { groups } = computeRects(
      createLayout(full.map(({ id }) => id)),
      { x: 0, y: 0, w: 800, h: 600 },
      { leastTab: () => leastTabOf(full) },
    );
    expect(groups[0]!.tabs[1]!.rect.w).toBe(least * BASE_REM);
  });

  it('come from the windowing sizes, for tabs that the frame gives no place', async () => {
    const wrapper = await mountTabs();
    const tab = wrapper.get<HTMLElement>('[data-panel-tab]');
    const set = (name: string) => tab.element.style.getPropertyValue(name);
    expect(set('--tab-most')).toBe(`${metrics.maxTab}rem`);
    expect(tab.classes()).toEqual(
      expect.arrayContaining(['flex-auto', 'min-w-(--tab-least)', 'max-w-(--tab-most)']),
    );
    wrapper.unmount();
  });

  it('keep room for the close button of the chosen tab alone', async () => {
    const closing = [
      { ...symbolled[0]!, closable: true },
      { ...symbolled[1]!, closable: true },
    ];
    const wrapper = await mountTabs({ tabs: closing });
    const closeOf = (name: string) => wrapper.get(`[aria-label="Close ${name}"]`).classes();
    // The one of another tab lies over the end of its name, so nothing moves as it shows.
    const over = ['absolute', 'bg-muted', 'opacity-0', 'group-hover:opacity-100'];
    expect(closeOf('History')).toEqual(expect.arrayContaining(over));
    expect(closeOf('Inspector')).not.toContain('absolute');
    expect(closeOf('Inspector')).not.toContain('opacity-0');
    await wrapper.setProps({ active: 'history' });
    expect(closeOf('Inspector')).toEqual(expect.arrayContaining(over));
    expect(closeOf('History')).not.toContain('absolute');
  });
});

const rightClick = () =>
  new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });

describe("MagiciansPanelTabs' button that adds a tab", () => {
  it('stands right after the last tab, and the rest of the bar still carries the group', async () => {
    const wrapper = await mountSuspended(MagiciansPanelTabs, {
      props: { tabs, active: 'details', label: 'Inspector' },
      slots: { add: () => 'Add' },
    });
    const list = wrapper.get<HTMLElement>('[role=tablist]');
    expect(list.element.style.flex).toBe(`0 1 ${tabs.length * metrics.maxTab}rem`);
    expect(list.element.nextElementSibling!.textContent).toBe('Add');
    await wrapper.get('[data-slot=bar-rest]').trigger('pointerdown');
    expect(wrapper.emitted('pressBar')).toHaveLength(1);
  });

  it('is not there without one, and the list fills the bar', async () => {
    const wrapper = await mountTabs();
    expect(wrapper.find('[data-slot=add-tab]').exists()).toBe(false);
    expect(wrapper.get('[role=tablist]').classes()).toContain('flex-1');
  });
});

describe('MagiciansPanelTabs', () => {
  it('gives a tab the accessible name that the app gives it, beside its own name', async () => {
    const tab = { id: 'binder', title: 'Binder', name: 'Binder, opens in 2: Install' };
    const wrapper = await mountTabs({ tabs: [tab] });
    expect(wrapper.get('[role=tab]').attributes('aria-label')).toBe(tab.name);
    expect(wrapper.get('[data-slot=tab-name]').text()).toBe('Binder');
  });

  it('names its list, and marks the active tab, the one the keyboard reaches', async () => {
    const wrapper = await mountTabs();
    expect(wrapper.find('[role=tablist]').attributes('aria-label')).toBe('Inspector');
    const inspector = tabOf(wrapper, 'Inspector');
    expect(inspector.attributes()).toMatchObject({
      'aria-selected': 'true',
      tabindex: '0',
      id: 't-details',
      title: "Shows the document's details",
    });
    expect(tabOf(wrapper, 'History').attributes()).toMatchObject({
      'aria-selected': 'false',
      tabindex: '-1',
      'aria-controls': 'p-history',
      title: 'History',
    });
    expect(inspector.element.parentElement!.classList).toContain('bg-default');
    wrapper.unmount();
  });

  it('shares the strip out between its tabs, unless each says where it goes', async () => {
    const wrapper = await mountTabs();
    const holder = tabOf(wrapper, 'History').element.parentElement!;
    expect(holder.classList).toContain('relative');
    const place = { left: '10px', top: '0px', width: '100px', height: '34px' };
    const placedTabs = await mountTabs({ tabs: [{ ...tabs[0], place }] });
    const at = placedTabs.find('[data-panel-tab]');
    expect(at.classes()).toContain('absolute');
    expect(at.attributes('style')).toContain('left: 10px');
    const none = await mountTabs({ tabs: [] });
    expect(none.findAll('[role=tab]')).toHaveLength(0);
    for (const each of [wrapper, placedTabs, none]) {
      each.unmount();
    }
  });

  it('shows a tab pressed with the main button, and passes on the press', async () => {
    const wrapper = await mountTabs();
    await tabOf(wrapper, 'History').trigger('mousedown', { button: 0 });
    await tabOf(wrapper, 'History').trigger('mousedown', { button: 2 });
    await tabOf(wrapper, 'History').trigger('pointerdown');
    expect(wrapper.emitted('activate')).toEqual([['history']]);
    expect(wrapper.emitted('press')?.[0]?.[1]).toBe('history');
    // A click by the pointer was its press. One from the keyboard shows the tab.
    await tabOf(wrapper, 'History').trigger('click', { detail: 1 });
    expect(wrapper.emitted('activate')).toHaveLength(1);
    await tabOf(wrapper, 'History').trigger('click', { detail: 0 });
    expect(wrapper.emitted('activate')?.[1]).toEqual(['history']);
    wrapper.unmount();
  });

  it('leaves a press to a frame that drags its tabs', async () => {
    const wrapper = await mountTabs({ showOnPress: false });
    await tabOf(wrapper, 'History').trigger('mousedown', { button: 0 });
    expect(wrapper.emitted('activate')).toBeUndefined();
    wrapper.unmount();
  });

  it('goes from tab to tab by the arrow keys, round at the ends, and by Home and End', async () => {
    const wrapper = await mountTabs();
    const steps: [string, string, string][] = [
      ['Inspector', 'ArrowRight', 'history'],
      ['History', 'ArrowRight', 'details'],
      ['Inspector', 'ArrowLeft', 'history'],
      ['History', 'ArrowLeft', 'details'],
      ['Inspector', 'End', 'history'],
      ['History', 'Home', 'details'],
    ];
    for (const [from, pressed, to] of steps) {
      expect(key(wrapper, from, pressed).defaultPrevented).toBe(true);
      expect(wrapper.emitted('activate')?.at(-1)).toEqual([to]);
    }
    expect(document.activeElement?.textContent).toBe('Inspector');
    expect(key(wrapper, 'Inspector', 'a').defaultPrevented).toBe(false);
    // A key on the strip but not on a tab is not the list's.
    wrapper
      .find('[role=tablist]')
      .element.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(wrapper.emitted('activate')).toHaveLength(steps.length);
    wrapper.unmount();
  });

  it("marks the active tab of the place with the focus, and the tab that's carried", async () => {
    const wrapper = await mountTabs({ focused: 'details', carried: 'history' });
    const holder = (name: string) => tabOf(wrapper, name).element.parentElement!.className;
    expect(holder('Inspector')).toContain('shadow-[inset_0_2px_0_var(--ui-primary)]');
    expect(holder('History')).toContain('opacity-40');
    wrapper.unmount();
  });

  it('gives a chosen tab a muted bar, unless its place has the focus', async () => {
    const wrapper = await mountTabs({ muted: 'details' });
    const cell = () => tabOf(wrapper, 'Inspector').element.parentElement!.classList;
    expect(cell()).toContain(MUTED_BAR);
    await wrapper.setProps({ focused: 'details' });
    expect(cell()).toContain(ACTIVE_BAR);
    expect(cell()).not.toContain(MUTED_BAR);
    await wrapper.setProps({ focused: undefined, muted: 'history' });
    expect(tabOf(wrapper, 'History').element.parentElement!.classList).not.toContain(MUTED_BAR);
  });

  it('gives the active tab of the app its bar also behind another, and while the focus is elsewhere', async () => {
    const wrapper = await mountTabs({ marked: 'history', muted: 'details' });
    const cell = (name: string) => tabOf(wrapper, name).element.parentElement!.classList;
    expect(cell('History')).toContain(ACTIVE_BAR);
    expect(cell('Inspector')).toContain(MUTED_BAR);
    await wrapper.setProps({ active: 'history' });
    expect(cell('History')).toContain(ACTIVE_BAR);
  });

  it('joins the chosen tab to its panel, and draws the line under the bar past every other', async () => {
    const wrapper = await mountTabs({
      tabs: tabs.map((tab) => ({ ...tab, symbol: 'i-lucide-info' })),
    });
    // The bar draws the line inside itself, so a cell with a fill of its own covers it.
    expect(wrapper.classes()).toContain('shadow-[inset_0_-1px_0_var(--ui-border)]');
    expect(wrapper.classes()).not.toContain('border-b');
    const fills = (name: string) =>
      [...tabOf(wrapper, name).element.parentElement!.classList].filter((each) =>
        each.startsWith('bg-'),
      );
    expect(fills('Inspector')).toEqual(['bg-default']);
    expect(fills('History')).toEqual([]);
    // With no focus in the group, the chosen tab has no primary bar.
    expect(wrapper.html()).not.toContain('--ui-primary');
    wrapper.unmount();
  });

  it('sets its buttons apart from its tabs with a line, only where it has buttons', async () => {
    const wrapper = await mountTabs({ canCollapse: true });
    const end = wrapper.get('[data-slot=bar-buttons]');
    expect(end.classes()).toEqual(
      expect.arrayContaining(['border-l', 'border-muted', 'empty:hidden']),
    );
    expect(end.classes().filter((each) => each.startsWith('bg-'))).toEqual([]);
    await wrapper.setProps({ canCollapse: undefined });
    expect(end.element.matches(':empty')).toBe(true);
    wrapper.unmount();
  });

  it('marks a tab with its icon, and shows a skeleton while its page loads', async () => {
    const wrapper = await mountTabs({
      tabs: [
        { id: 'out', title: 'Outside', icon: { name: 'i-lucide-shield', label: 'Sandboxed' } },
        { id: 'slow', title: 'Slow', loading: true, always: true },
      ],
    });
    const mark = wrapper.findAll('[aria-label="Sandboxed"]');
    expect(mark).toHaveLength(1);
    expect(mark[0]!.classes()).not.toContain('text-error');
    expect(wrapper.findComponent({ name: 'USkeleton' }).exists()).toBe(true);
    expect(wrapper.find('[data-tooltip=always]').attributes('title')).toBe('Slow');
    wrapper.unmount();
  });

  it('draws the mark of a tab with an error in the error colour', async () => {
    const icon = { name: 'i-lucide-circle-alert', label: 'The compile stops.', error: true };
    const wrapper = await mountTabs({ tabs: [{ id: 'out', title: 'Warnings', icon }] });
    const mark = wrapper.find('[data-slot=tab-mark]');
    expect(mark.classes()).toContain('text-error');
    expect(mark.attributes('aria-label')).toBe('The compile stops.');
    wrapper.unmount();
  });

  it("asks for a tab's own menu on a right click, only when it has one", async () => {
    const plain = await mountTabs();
    const first = rightClick();
    tabOf(plain, 'History').element.dispatchEvent(first);
    expect(first.defaultPrevented).toBe(false);
    expect(plain.emitted('menu')).toBeUndefined();
    plain.unmount();
    const menus = await mountTabs({ tabMenus: true });
    const second = rightClick();
    tabOf(menus, 'History').element.dispatchEvent(second);
    expect(second.defaultPrevented).toBe(true);
    expect(menus.emitted('menu')).toEqual([['history']]);
    // A key sends no button, and has the menu open at the tab.
    const keyed = new MouseEvent('contextmenu', { cancelable: true, clientX: 40, clientY: 30 });
    tabOf(menus, 'History').element.dispatchEvent(keyed);
    expect(menus.emitted('menu')!.at(-1)).toEqual(['history', { x: 40, y: 30 }]);
    menus.unmount();
  });

  it('closes a tab that can close, and says why one cannot', async () => {
    const refused = 'The Installer is working here, so this tab stays open.';
    const wrapper = await mountTabs({
      tabs: [
        { id: 'a', title: 'A', closable: true },
        { id: 'b', title: 'B', closable: true, closeRefused: refused },
      ],
      active: 'a',
    });
    expect(wrapper.find('button[aria-label="Close A"]').attributes('title')).toBe('Closes A');
    await wrapper.find('button[aria-label="Close A"]').trigger('click');
    const kept = wrapper.find('button[aria-label="Close B"]');
    expect(kept.attributes()).toMatchObject({ 'aria-disabled': 'true', title: refused });
    expect(kept.classes()).toEqual(expect.arrayContaining(GREYED));
    await kept.trigger('click');
    expect(wrapper.emitted('close')).toEqual([['a']]);
    wrapper.unmount();
  });

  it('holds only tabs in its list: the close buttons are for the pointer, out of focus and out of the tree', async () => {
    const wrapper = await mountTabs({
      tabs: [
        { id: 'a', title: 'A', closable: true },
        { id: 'b', title: 'B' },
      ],
      active: 'a',
    });
    const list = wrapper.find('[role=tablist]').element;
    const holders = [...list.querySelectorAll('div')];
    // The part that holds the two tabs, and the cell of each.
    expect(holders).toHaveLength(3);
    expect(new Set(holders.map((each) => each.getAttribute('role')))).toEqual(
      new Set(['presentation']),
    );
    const close = wrapper.find('button[aria-label="Close A"]');
    expect(close.attributes()).toMatchObject({ 'aria-hidden': 'true', tabindex: '-1' });
    const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    close.element.dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
    const shown = [...list.querySelectorAll('button:not([aria-hidden=true])')];
    expect(shown.map((each) => each.getAttribute('role'))).toEqual(['tab', 'tab']);
    wrapper.unmount();
  });

  it('collapses the place, says why it cannot, and has no button when it is not asked to', async () => {
    const wrapper = await mountTabs({ canCollapse: true });
    const button = () => wrapper.find('button[aria-label="Collapse to a strip"]');
    expect(button().attributes('title')).toBe('Collapses this to a strip');
    await wrapper.setProps({ collapseKeys: '⌥⌘B' });
    expect(button().attributes('title')).toBe('Collapses this to a strip (⌥⌘B)');
    await button().trigger('click');
    expect(wrapper.emitted('collapse')).toHaveLength(1);
    await wrapper.setProps({ canCollapse: false });
    expect(button().attributes()).toMatchObject({
      'aria-disabled': 'true',
      title: 'Nothing else in the window is open to take its place',
    });
    expect(button().classes()).toEqual(expect.arrayContaining(GREYED));
    await button().trigger('click');
    expect(wrapper.emitted('collapse')).toHaveLength(1);
    await wrapper.setProps({ canCollapse: undefined });
    expect(button().exists()).toBe(false);
    wrapper.unmount();
  });

  it('keeps a tab that cannot be shown now in its place, saying why, but never shows it', async () => {
    const why = 'Diff compares versions from git, which only the desktop app reads.';
    const wrapper = await mountTabs({
      tabs: [...tabs, { id: 'diff', title: 'Diff', refused: why }],
    });
    const diff = tabOf(wrapper, 'Diff');
    expect(diff.attributes()).toMatchObject({
      'aria-disabled': 'true',
      'aria-description': why,
      title: why,
    });
    expect(tabOf(wrapper, 'History').attributes('aria-disabled')).toBeUndefined();
    // Greyed out, unless it is the one that shows, which still looks it.
    // Its name greys out in a text colour, which still reads at 4.5:1, unless it is the one that
    // shows, which still looks it.
    expect(diff.classes()).toContain('aria-disabled:text-dimmed');
    for (const each of GREYED) {
      expect(diff.classes()).not.toContain(each);
    }
    await wrapper.setProps({ active: 'diff' });
    expect(diff.classes()).not.toContain('aria-disabled:text-dimmed');
    await wrapper.setProps({ active: 'details' });
    await diff.trigger('mousedown', { button: 0 });
    await diff.trigger('click', { detail: 0 });
    // The arrows still reach it, as they reach every tab, and it says why there.
    expect(key(wrapper, 'History', 'ArrowRight').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(diff.element);
    expect(wrapper.emitted('activate')).toBeUndefined();
    key(wrapper, 'Diff', 'Home');
    expect(wrapper.emitted('activate')).toEqual([['details']]);
    wrapper.unmount();
  });

  it("holds the place's own buttons before its collapse", async () => {
    const wrapper = await mountSuspended(MagiciansPanelTabs, {
      props: { tabs, active: 'details', label: 'Inspector', canCollapse: true },
      slots: { controls: () => 'Own' },
    });
    expect(wrapper.text()).toContain('Own');
    wrapper.unmount();
  });
});

/** What a strip's size watcher is told, as the strip changes size. */
let resized = () => {};

/** Sets sizes a layout would give an element. */
function laid(element: Element, sizes: Record<string, number>) {
  for (const [name, value] of Object.entries(sizes)) {
    Object.defineProperty(element, name, { value, configurable: true });
  }
}

const shownNames = (wrapper: Awaited<ReturnType<typeof mountTabs>>) =>
  wrapper.findAll('[data-slot=tab-name]').map((name) => name.text());

const symbolled: PanelTab[] = [
  { ...tabs[0]!, symbol: 'i-lucide-info' },
  { ...tabs[1]!, symbol: 'i-lucide-history' },
];

/**
 * Lays the strip out `width` wide, where each name needs 80 pixels and has 40, in a tab 60 wide,
 * so every name needs a strip of 200, and tells the strip.
 */
async function narrowed(wrapper: Awaited<ReturnType<typeof mountTabs>>, width: number) {
  for (const name of wrapper.findAll('[data-slot=tab-name]')) {
    laid(name.element, { scrollWidth: 80, clientWidth: 40 });
    laid(name.element.closest('[data-panel-tab]')!, { offsetWidth: 60 });
  }
  laid(wrapper.find('[role=tablist]').element, { clientWidth: width });
  resized();
  await nextTick();
}

/** Cuts each name to 20 pixels, in a tab 50 wide. The first needs 60, and each next one 20 more. */
function cut(wrapper: Awaited<ReturnType<typeof mountTabs>>) {
  wrapper.findAll('[data-slot=tab-name]').forEach((name, at) => {
    laid(name.element, { scrollWidth: 60 + at * 20, clientWidth: 20 });
    laid(name.element.closest('[data-panel-tab]')!, { offsetWidth: 50 });
  });
}

describe("MagiciansPanelTabs' names, in a strip too narrow for them", () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(told: () => void) {
          resized = told;
        }
        observe() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows each symbol for want of room, its name its accessible name and its tooltip', async () => {
    const wrapper = await mountTabs({ tabs: symbolled });
    await narrowed(wrapper, 120);
    expect(shownNames(wrapper)).toEqual([]);
    const [inspector, history] = wrapper.findAll('[role=tab]');
    expect(inspector!.attributes()).toMatchObject({
      'aria-label': 'Inspector',
      title: "Inspector. Shows the document's details",
    });
    expect(history!.attributes()).toMatchObject({ 'aria-label': 'History', title: 'History' });
    expect(inspector!.find('.iconify').attributes('class')).not.toBe(
      history!.find('.iconify').attributes('class'),
    );
    // Wide enough again for every name, it shows them in full.
    laid(wrapper.find('[role=tablist]').element, { clientWidth: 200 });
    resized();
    await nextTick();
    expect(shownNames(wrapper)).toEqual(['Inspector', 'History']);
    expect(wrapper.find('[role=tab]').attributes('aria-label')).toBeUndefined();
    wrapper.unmount();
  });

  it.each([
    { bar: 'that shares out its room', place: undefined, needed: 200 },
    { bar: 'whose frame places its tabs', place: { left: '0px', width: '50px' }, needed: 220 },
  ])('shows the names again once each fits, in a bar $bar', async ({ place, needed }) => {
    const wrapper = await mountTabs({ tabs: symbolled.map((tab) => ({ ...tab, place })) });
    const list = wrapper.get('[role=tablist]').element;
    cut(wrapper);
    for (const [width, names] of [
      [100, []],
      [needed - 10, []],
      [needed, ['Inspector', 'History']],
    ] as const) {
      laid(list, { clientWidth: width });
      resized();
      await nextTick();
      expect(shownNames(wrapper)).toEqual(names);
    }
  });

  it('measures its names again when the chosen tab takes room for its close button', async () => {
    const wrapper = await mountTabs({
      tabs: symbolled.map((tab) => ({ ...tab, closable: true })),
      active: null,
    });
    cut(wrapper);
    await wrapper.setProps({ active: 'history' });
    // The strip draws the button, measures its names, and then draws the symbols.
    await nextTick();
    await nextTick();
    expect(shownNames(wrapper)).toEqual([]);
  });

  it('measures its names again as the close button moves from one tab to another', async () => {
    const wrapper = await mountTabs({ tabs: symbolled.map((tab) => ({ ...tab, closable: true })) });
    expect(shownNames(wrapper)).toEqual(['Inspector', 'History']);
    cut(wrapper);
    await wrapper.setProps({ active: 'history' });
    await nextTick();
    await nextTick();
    expect(shownNames(wrapper)).toEqual([]);
  });

  it('keeps its names where one is longer than the most width of a tab, in a strip with room', async () => {
    const wrapper = await mountTabs({ tabs: symbolled });
    const [short, long] = wrapper.findAll('[data-slot=tab-name]');
    laid(short!.element, { scrollWidth: 40, clientWidth: 40 });
    laid(short!.element.closest('[data-panel-tab]')!, { offsetWidth: 60 });
    laid(long!.element, { scrollWidth: 400, clientWidth: 140 });
    const most = metrics.maxTab * BASE_REM;
    laid(long!.element.closest('[data-panel-tab]')!, { offsetWidth: most });
    const list = wrapper.get('[role=tablist]').element;
    laid(list, { clientWidth: 900 });
    resized();
    await nextTick();
    expect(shownNames(wrapper)).toEqual(['Inspector', 'History']);
    // In a strip too short for the two, the names go, and come back at that same most width.
    laid(long!.element.closest('[data-panel-tab]')!, { offsetWidth: 100 });
    for (const [width, names] of [
      [160, []],
      [60 + most, ['Inspector', 'History']],
    ] as const) {
      laid(list, { clientWidth: width });
      resized();
      await nextTick();
      expect(shownNames(wrapper)).toEqual(names);
    }
  });

  it('counts a tab that loads at its own width, and measures its name once it has one', async () => {
    const wrapper = await mountTabs({ tabs: [symbolled[0]!, { ...symbolled[1]!, loading: true }] });
    const cells = wrapper.findAll('[data-panel-tab]');
    laid(cells[1]!.element, { offsetWidth: 90 });
    const list = wrapper.get('[role=tablist]').element;
    // The name needs 100 pixels, and the skeleton's tab has 90.
    for (const [width, names] of [
      [120, []],
      [180, []],
      [190, ['Inspector']],
    ] as const) {
      if (width === 120) {
        await narrowed(wrapper, width);
      } else {
        laid(list, { clientWidth: width });
        resized();
        await nextTick();
      }
      expect(shownNames(wrapper)).toEqual(names);
    }
    laid(wrapper.get('[data-slot=tab-name]').element, { scrollWidth: 80, clientWidth: 40 });
    await wrapper.setProps({ tabs: symbolled });
    await nextTick();
    await nextTick();
    expect(shownNames(wrapper)).toEqual([]);
  });

  it('shows each symbol beside its name while every name fits', async () => {
    const wrapper = await mountTabs({ tabs: symbolled });
    const [inspector, history] = wrapper.findAll('[role=tab]');
    expect(inspector!.text()).toBe('Inspector');
    expect(inspector!.find('[data-slot=tab-symbol]').classes()).toContain('i-lucide:info');
    expect(history!.find('[data-slot=tab-symbol]').classes()).toContain('i-lucide:history');
    await narrowed(wrapper, 120);
    expect(wrapper.findAll('[data-slot=tab-symbol]')).toHaveLength(symbolled.length);
    expect(shownNames(wrapper)).toEqual([]);
    wrapper.unmount();
  });

  it('shows new names in full again, and keeps them where they fit', async () => {
    const wrapper = await mountTabs({ tabs: symbolled });
    await narrowed(wrapper, 120);
    await wrapper.setProps({ tabs: [symbolled[0]!] });
    await nextTick();
    expect(shownNames(wrapper)).toEqual(['Inspector']);
    resized();
    await nextTick();
    expect(shownNames(wrapper)).toEqual(['Inspector']);
    wrapper.unmount();
  });

  it('measures nothing once its tabs are gone, though their names changed as they went', async () => {
    const wrapper = await mountTabs({ tabs: symbolled });
    void wrapper.setProps({ tabs: [symbolled[0]!] });
    // The strip draws the new names, and goes before anything can measure them.
    await nextTick();
    wrapper.unmount();
    await nextTick();
    expect(document.querySelector('[role=tablist]')).toBeNull();
  });

  it('greys out the symbol of a tab that cannot be shown now, as an icon-only button', async () => {
    const refused = 'Diff compares versions from git, which only the desktop app reads.';
    const wrapper = await mountTabs({ tabs: [symbolled[0]!, { ...symbolled[1]!, refused }] });
    await narrowed(wrapper, 120);
    const history = wrapper.findAll('[role=tab]')[1]!;
    expect(history.attributes('aria-disabled')).toBe('true');
    expect(history.classes()).toEqual(expect.arrayContaining(GREYED));
    expect(history.classes()).not.toContain('aria-disabled:text-dimmed');
    wrapper.unmount();
  });

  it('shows the symbols alone beside a tab that has only its name, as a document does', async () => {
    const wrapper = await mountTabs({ tabs: [symbolled[0], tabs[1]] });
    await narrowed(wrapper, 120);
    expect(shownNames(wrapper)).toEqual(['History']);
    expect(wrapper.findAll('[data-slot=tab-symbol]')).toHaveLength(1);
    const least = wrapper
      .findAll<HTMLElement>('[data-panel-tab]')
      .map(({ element }) => element.style.getPropertyValue('--tab-least'));
    expect(least).toEqual([`${metrics.minTab}rem`, `${metrics.minNamedTab}rem`]);
  });

  it('keeps every name where only one that has no symbol is cut, by the most width of a tab', async () => {
    const wrapper = await mountTabs({ tabs: [symbolled[0], tabs[1]] });
    const [, long] = wrapper.findAll('[data-slot=tab-name]');
    laid(long!.element, { scrollWidth: 400, clientWidth: 100 });
    resized();
    await nextTick();
    expect(shownNames(wrapper)).toEqual(['Inspector', 'History']);
  });

  it('counts a name with no symbol at the most width of a tab, to show the names again', async () => {
    const wrapper = await mountTabs({ tabs: [symbolled[0], tabs[1]] });
    const [short, long] = wrapper.findAll('[data-slot=tab-name]');
    laid(short!.element, { scrollWidth: 80, clientWidth: 40 });
    laid(short!.element.closest('[data-panel-tab]')!, { offsetWidth: 60 });
    laid(long!.element, { scrollWidth: 900, clientWidth: 40 });
    laid(long!.element.closest('[data-panel-tab]')!, { offsetWidth: 60 });
    const list = wrapper.get('[role=tablist]').element;
    const needed = 100 + metrics.maxTab * BASE_REM;
    for (const [width, names] of [
      [needed - 10, ['History']],
      [needed, ['Inspector', 'History']],
    ] as const) {
      laid(list, { clientWidth: width });
      resized();
      await nextTick();
      expect(shownNames(wrapper)).toEqual(names);
    }
  });

  it('puts the focus ring on the whole cell, never on the room that its close button leaves', async () => {
    const wrapper = await mountTabs({
      tabs: symbolled.map((tab) => ({ ...tab, closable: true })),
    });
    await narrowed(wrapper, 120);
    const tab = wrapper.get('[role=tab]');
    expect(tab.classes()).toContain('outline-none');
    expect(tab.element.closest('[data-panel-tab]')!.classList).toContain(
      'has-[[role=tab]:focus-visible]:outline-2',
    );
  });
});

const mountGutter = (props: Record<string, unknown> = {}) =>
  mountSuspended(MagiciansPanelGutter, {
    props: { dir: 'row', enabled: true, label: 'Side panel width', share: 20, ...props },
  });

function keyOn(wrapper: Awaited<ReturnType<typeof mountGutter>>, pressed: string) {
  const event = new KeyboardEvent('keydown', { key: pressed, cancelable: true });
  wrapper.element.dispatchEvent(event);
  return event;
}

describe('MagiciansPanelGutter', () => {
  it('says what it resizes and where it sits, and takes the focus', async () => {
    const wrapper = await mountGutter({ controls: 'pane-left' });
    expect(wrapper.attributes()).toMatchObject({
      role: 'separator',
      'aria-label': 'Side panel width',
      'aria-controls': 'pane-left',
      'aria-orientation': 'vertical',
      'aria-valuenow': '20',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      tabindex: '0',
      title:
        'Resizes the panels when dragged, or with the arrow keys. Shares the room evenly on a double-click or the = key',
      'aria-keyshortcuts': 'Enter =',
    });
    expect(wrapper.classes()).toContain('cursor-col-resize');
    const across = await mountGutter({ dir: 'column' });
    expect(across.attributes('aria-orientation')).toBe('horizontal');
    expect(across.classes()).toContain('cursor-row-resize');
  });

  it('names what it resizes in its tooltip, where it is given', async () => {
    const wrapper = await mountGutter({ resizes: 'the side panel' });
    expect(wrapper.attributes('title')).toBe(
      'Resizes the side panel when dragged, or with the arrow keys. Shares the room evenly on a double-click or the = key',
    );
  });

  it("moves 1rem for each arrow across it, at the page's rem", async () => {
    const wrapper = await mountGutter();
    keyOn(wrapper, 'ArrowRight');
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    expect(wrapper.emitted('by')).toEqual([[rem]]);
  });

  it('moves by a step in rem for each arrow across it, and all the way for Home and End', async () => {
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    const wrapper = await mountGutter({ step: 10 / rem });
    for (const pressed of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) {
      expect(keyOn(wrapper, pressed).defaultPrevented).toBe(true);
    }
    expect(keyOn(wrapper, 'ArrowUp').defaultPrevented).toBe(false);
    expect(wrapper.emitted('by')).toEqual([[10], [-10], [-100_000], [100_000]]);
    // Its keys are no drag.
    expect(wrapper.emitted('start')).toBeUndefined();
  });

  it('follows a drag from where it started', async () => {
    const wrapper = await mountGutter();
    wrapper.element.setPointerCapture = vi.fn<HTMLElement['setPointerCapture']>();
    await wrapper.trigger('pointerdown', { clientX: 100 });
    await wrapper.trigger('pointermove', { clientX: 130 });
    await wrapper.trigger('pointerup');
    expect(wrapper.emitted('move')).toEqual([[30]]);
    expect(wrapper.emitted('end')).toEqual([[false]]);
    const down = await mountGutter({ dir: 'column' });
    down.element.setPointerCapture = vi.fn<HTMLElement['setPointerCapture']>();
    await down.trigger('pointerdown', { clientY: 100 });
    await down.trigger('pointermove', { clientY: 90 });
    expect(down.emitted('move')).toEqual([[-10]]);
    down.unmount();
  });

  it('says that a cancelled drag is cancelled', async () => {
    const wrapper = await mountGutter();
    wrapper.element.setPointerCapture = vi.fn<HTMLElement['setPointerCapture']>();
    await wrapper.trigger('pointerdown', { clientX: 100 });
    await wrapper.trigger('pointercancel');
    expect(wrapper.emitted('end')).toEqual([[true]]);
  });

  it('opens a folded group by a drag alone, where it has no two open ones to resize', async () => {
    const wrapper = await mountGutter({ enabled: false, opens: true });
    wrapper.element.setPointerCapture = vi.fn<HTMLElement['setPointerCapture']>();
    expect(wrapper.attributes()).toMatchObject({
      'aria-disabled': 'true',
      'aria-keyshortcuts': 'Enter',
      title:
        'Opens the folded panel beside it when dragged. The arrow keys move it once the panel is open',
    });
    expect(wrapper.classes()).toContain('cursor-col-resize');
    keyOn(wrapper, 'ArrowRight');
    keyOn(wrapper, '=');
    expect(wrapper.emitted('by')).toBeUndefined();
    await wrapper.trigger('pointerdown', { clientX: 100 });
    await wrapper.trigger('pointermove', { clientX: 300 });
    await wrapper.trigger('pointerup');
    expect(wrapper.emitted('move')).toEqual([[200]]);
  });

  it('says that a drag opens the folded group, and that the keys resize the open ones', async () => {
    const wrapper = await mountGutter({ opens: true });
    expect(wrapper.attributes('title')).toBe(
      'Opens the folded panel beside it when dragged. Resizes the panels with the arrow keys. Shares the room evenly on a double-click or the = key',
    );
    expect(wrapper.attributes('aria-disabled')).toBeUndefined();
  });

  it('stays put beside a collapsed group, saying why, and Enter still brings the group back', async () => {
    const wrapper = await mountGutter({ enabled: false });
    expect(wrapper.attributes()).toMatchObject({
      'aria-disabled': 'true',
      tabindex: '0',
      'aria-keyshortcuts': 'Enter',
      title: 'A collapsed panel beside it keeps its size',
    });
    await wrapper.trigger('pointerdown');
    keyOn(wrapper, 'ArrowRight');
    await wrapper.trigger('dblclick');
    keyOn(wrapper, '=');
    expect(wrapper.emitted('start')).toBeUndefined();
    expect(wrapper.emitted('even')).toBeUndefined();
    expect(keyOn(wrapper, 'Enter').defaultPrevented).toBe(true);
    expect(wrapper.emitted('fold')).toHaveLength(1);
  });

  it('folds by Enter and evens its split by a double-click or the = key', async () => {
    const wrapper = await mountGutter();
    keyOn(wrapper, 'Enter');
    await wrapper.trigger('dblclick');
    expect(keyOn(wrapper, '=').defaultPrevented).toBe(true);
    // = with a modifier is another command's, such as Zoom In on Command-=.
    for (const held of ['metaKey', 'ctrlKey', 'altKey']) {
      const zoom = new KeyboardEvent('keydown', { key: '=', [held]: true, cancelable: true });
      wrapper.element.dispatchEvent(zoom);
      expect(zoom.defaultPrevented).toBe(false);
    }
    expect(wrapper.emitted('fold')).toHaveLength(1);
    expect(wrapper.emitted('even')).toHaveLength(2);
    expect(wrapper.emitted('move')).toBeUndefined();
  });

  it('says why it stays put in the words it is given', async () => {
    const wrapper = await mountGutter({
      enabled: false,
      held: 'A folded panel beside it keeps its size',
    });
    expect(wrapper.attributes('title')).toBe('A folded panel beside it keeps its size');
  });
});

describe('MagiciansPanelStrip', () => {
  it('says what a click does, and turns its name when it stands upright', async () => {
    const upright = await mountSuspended(MagiciansPanelStrip, {
      props: { label: 'Binder', says: 'Brings back Binder', upright: true },
    });
    expect(upright.text()).toBe('Binder');
    expect(upright.attributes('title')).toBe('Brings back Binder');
    expect(upright.classes().join(' ')).toContain('writing-mode');
    const flat = await mountSuspended(MagiciansPanelStrip, {
      props: { label: 'Spend', says: 'Brings back Spend', upright: false },
    });
    expect(flat.classes().join(' ')).not.toContain('writing-mode');
    await flat.trigger('click');
    expect(flat.emitted('restore')).toHaveLength(1);
  });

  it('has a button for each tab, which brings the group back on that tab', async () => {
    const strip = await mountSuspended(MagiciansPanelStrip, {
      props: {
        label: 'Side panel',
        says: 'Brings back the side panel',
        upright: true,
        tabs: [
          { id: 'details', title: 'Inspector' },
          { id: 'history', title: 'History' },
        ],
      },
    });
    expect(strip.attributes()).toMatchObject({ role: 'group', 'aria-label': 'Side panel' });
    const [inspector, history] = strip.findAll('button');
    expect(inspector!.attributes('title')).toBe('Brings back Inspector');
    expect(inspector!.classes().join(' ')).toContain('writing-mode');
    await history!.trigger('click');
    expect(strip.emitted('restoreTab')).toEqual([['history']]);
    expect(strip.emitted('restore')).toBeUndefined();
    await strip.setProps({ upright: false });
    expect(strip.find('button').classes().join(' ')).not.toContain('writing-mode');
  });
});

const mountStrip = (tabbed: boolean) =>
  mountSuspended(MagiciansPanelStrip, {
    props: {
      label: 'Side panel',
      says: 'Brings back the side panel',
      upright: true,
      tabs: tabbed
        ? [
            { id: 'details', title: 'Inspector' },
            { id: 'history', title: 'History' },
          ]
        : undefined,
    },
    attachTo: document.body,
  });
/** A press on the page as a double-click's `count`th, which says whether the page took it. */
function pressInRun(on: EventTarget, count: number) {
  const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: count });
  on.dispatchEvent(event);
  return event.defaultPrevented;
}
/** The `count`th click of a run, at `on`. */
const click = (on: Element, count: number) =>
  on.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: count }));

it('has a tab on a strip say more than its name, such as where its list opens', async () => {
  const says = 'Brings back Binder. Opens in 2: Install';
  const strip = await mountSuspended(MagiciansPanelStrip, {
    props: {
      label: 'Binder',
      says: 'Brings back Binder',
      upright: true,
      tabs: [
        { id: 'binder', title: 'Binder', says, name: 'Binder, opens in 2: Install' },
        { id: 'search', title: 'Search' },
      ],
    },
  });
  const [binder, search] = strip.findAll('[data-strip-tab]');
  expect(binder!.attributes()).toMatchObject({
    title: says,
    'aria-label': 'Binder, opens in 2: Install',
  });
  expect(binder!.text()).toBe('Binder');
  expect(search!.attributes('title')).toBe('Brings back Search');
  expect(search!.attributes('aria-label')).toBeUndefined();
});

describe("MagiciansPanelStrip's clicks", () => {
  // A press that starts a run of its own takes away the guard a click arms, even after a failure.
  afterEach(() => {
    pressInRun(document, 1);
  });

  it('starts no text selection from a press anywhere on it', async () => {
    for (const tabbed of [true, false]) {
      const strip = await mountStrip(tabbed);
      for (const on of [strip.element, ...strip.findAll('button').map((each) => each.element)]) {
        const selecting = new Event('selectstart', { bubbles: true, cancelable: true });
        on.dispatchEvent(selecting);
        expect(selecting.defaultPrevented).toBe(true);
      }
    }
  });

  it('brings the group back once on a double-click, whose second press selects no text', async () => {
    const strip = await mountStrip(true);
    const history = strip.find('[data-strip-tab=history]').element;
    pressInRun(history, 1);
    click(history, 1);
    // Where the strip stays on screen, the second press and click land on the same tab.
    expect(pressInRun(history, 2)).toBe(true);
    click(history, 2);
    expect(strip.emitted('restoreTab')).toEqual([['history']]);
    // Where the group came back in its place, the second press lands on its panels instead.
    click(history, 1);
    expect(pressInRun(document.body, 2)).toBe(true);
    expect(strip.emitted('restoreTab')).toEqual([['history'], ['history']]);
    // A new click is the person's own, to select with as they like.
    expect(pressInRun(document.body, 1)).toBe(false);
    expect(pressInRun(document.body, 2)).toBe(false);
  });

  it('acts on a quick click on another of its buttons, which the browser counts as a second', async () => {
    const strip = await mountStrip(true);
    const [inspector, history, rest] = strip.findAll('button').map((each) => each.element);
    // A strip that stays on screen, as a drawer's does, takes each click of a quick run. The
    // browser counts each one on from the last.
    click(inspector!, 1);
    click(history!, 2);
    click(rest!, 3);
    click(rest!, 4);
    expect(strip.emitted('restoreTab')).toEqual([['details'], ['history']]);
    expect(strip.emitted('restore')).toHaveLength(1);
  });

  it('acts on a click on the same button again after a press somewhere else', async () => {
    const strip = await mountStrip(true);
    const history = strip.find('[data-strip-tab=history]').element;
    click(history, 1);
    // A press beside the strip, then one back on the same tab, which the browser counts on.
    pressInRun(document.body, 2);
    pressInRun(history, 3);
    click(history, 3);
    expect(strip.emitted('restoreTab')).toEqual([['history'], ['history']]);
  });

  it('brings the group back as it folded from a button on its empty part', async () => {
    const strip = await mountStrip(true);
    const buttons = strip.findAll('button');
    const rest = buttons.at(-1)!;
    expect(buttons.map((each) => each.attributes('data-strip-tab'))).toEqual([
      'details',
      'history',
      undefined,
    ]);
    expect(rest.attributes()).toMatchObject({
      type: 'button',
      'aria-label': 'Bring back Side panel',
      title: 'Brings back the group on the tab it last showed',
    });
    expect(rest.attributes('tabindex')).toBeUndefined();
    expect(rest.text()).toBe('');
    pressInRun(rest.element, 1);
    click(rest.element, 1);
    expect(pressInRun(rest.element, 2)).toBe(true);
    click(rest.element, 2);
    rest.element.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, detail: 2 }));
    expect(strip.emitted('restore')).toHaveLength(1);
    expect(strip.emitted('restoreTab')).toBeUndefined();
    // Enter or Space on it clicks with no count.
    await rest.trigger('click');
    expect(strip.emitted('restore')).toHaveLength(2);
  });

  it('brings back a strip with no tabs once on a double-click', async () => {
    const strip = await mountStrip(false);
    click(strip.element, 1);
    click(strip.element, 2);
    expect(strip.emitted('restore')).toHaveLength(1);
    expect(pressInRun(document.body, 2)).toBe(true);
  });
});

/** A press on an edge of the page, and what it reports. */
function pressOn(pointerId: number) {
  const edge = document.createElement('div');
  edge.setPointerCapture = vi.fn<HTMLElement['setPointerCapture']>();
  document.body.append(edge);
  const moved = vi.fn<(delta: number) => void>();
  const done = vi.fn<(cancelled: boolean) => void>();
  const down = new PointerEvent('pointerdown', { clientX: 50, pointerId });
  Object.defineProperty(down, 'currentTarget', { value: edge });
  pressEdge(down, (e) => e.clientX, moved, done);
  return { edge, moved, done };
}

/** Presses a key on the page, and says whether something took it. */
function typed(pressed: string) {
  const event = new KeyboardEvent('keydown', { key: pressed, bubbles: true, cancelable: true });
  document.body.dispatchEvent(event);
  return event.defaultPrevented;
}

describe('the edge helpers', () => {
  it("place from the view's corner", () => {
    expect(placed({ x: 10, y: 20, w: 30, h: 40 }, { x: 5, y: 5 })).toEqual({
      left: '5px',
      top: '15px',
      width: '30px',
      height: '40px',
    });
    expect(placed({ x: 1, y: 2, w: 3, h: 4 }).left).toBe('1px');
  });

  it('move an edge by the keys across it only', () => {
    expect(keyedEdge('ArrowDown', 'column', 8)).toBe(8);
    expect(keyedEdge('ArrowUp', 'column', 8)).toBe(-8);
    expect(keyedEdge('ArrowRight', 'column', 8)).toBeUndefined();
  });

  it('report the whole distance from the start of a press, and ignore one with no element', () => {
    const edge = document.createElement('div');
    edge.setPointerCapture = vi.fn<HTMLElement['setPointerCapture']>();
    const moved = vi.fn<(delta: number) => void>();
    const done = vi.fn<() => void>();
    const down = new PointerEvent('pointerdown', { clientX: 50 });
    Object.defineProperty(down, 'currentTarget', { value: edge });
    pressEdge(down, (e) => e.clientX, moved, done);
    edge.dispatchEvent(new PointerEvent('pointermove', { clientX: 70 }));
    edge.dispatchEvent(new PointerEvent('pointerup'));
    edge.dispatchEvent(new PointerEvent('pointermove', { clientX: 90 }));
    expect(moved.mock.calls).toEqual([[20]]);
    expect(done).toHaveBeenCalledOnce();
    pressEdge(new PointerEvent('pointerdown'), (e) => e.clientX, moved, done);
    expect(moved).toHaveBeenCalledOnce();
  });

  it.each([
    ['pointerup', false],
    ['pointercancel', true],
    ['lostpointercapture', true],
  ])('end a press on %s, once, and follow no later move: cancelled %s', (ending, cancelled) => {
    const { edge, moved, done } = pressOn(7);
    edge.dispatchEvent(new PointerEvent(ending, { pointerId: 7, bubbles: true }));
    expect(done.mock.calls).toEqual([[cancelled]]);
    edge.dispatchEvent(new PointerEvent('pointermove', { clientX: 90, pointerId: 7 }));
    for (const after of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      edge.dispatchEvent(new PointerEvent(after, { pointerId: 7, bubbles: true }));
    }
    expect(moved).not.toHaveBeenCalled();
    expect(done).toHaveBeenCalledOnce();
    edge.remove();
  });

  it('cancel a press on Escape, which goes no further, and on no other key', () => {
    const { edge, done } = pressOn(7);
    expect(typed('a')).toBe(false);
    expect(done).not.toHaveBeenCalled();
    expect(typed('Escape')).toBe(true);
    expect(done.mock.calls).toEqual([[true]]);
    // The next Escape is the page's again.
    expect(typed('Escape')).toBe(false);
    edge.remove();
  });

  it('end a press whose edge leaves the page, and none for the capture of another', () => {
    const { edge, done } = pressOn(7);
    const other = document.createElement('div');
    edge.after(other);
    other.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 7, bubbles: true }));
    document.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 8 }));
    expect(done).not.toHaveBeenCalled();
    edge.remove();
    // The browser reports the capture of an element that has gone at the document.
    document.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 7 }));
    expect(done).toHaveBeenCalledOnce();
    other.remove();
  });
});
