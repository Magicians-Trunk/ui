/** Several tabs of a bar chosen together: the choice, the moves, the bar and the drag. */
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { enableAutoUnmount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { effectScope, ref } from 'vue';
import {
  actedOn,
  chosenIn,
  choosing,
  howChosen,
  NONE_CHOSEN,
  useChosenTabs,
} from './chosen-tabs.ts';
import type { Bar, ChosenTabs } from './chosen-tabs.ts';
import { movePanels, movePoppedAlong, placeAlong } from './layout-several.ts';
import { activate, createLayout, groupsOf } from './layout.ts';
import { pinTab } from './layout-pins.ts';
import { popOut } from './layout-popped.ts';
import { joinWindow, poppedWindows } from './layout-popped-windows.ts';
import MagiciansPanelTabs from './MagiciansPanelTabs.vue';

enableAutoUnmount(afterEach);
afterEach(() => {
  vi.restoreAllMocks();
  delete document.documentElement.dataset.carrying;
});

const onA = (platform: string) =>
  vi.spyOn(globalThis.navigator, 'platform', 'get').mockReturnValue(platform);
const bar: Bar = { panels: ['a', 'b', 'c', 'd'], active: 'b' };
const several = (...panels: string[]): ChosenTabs => ({ panels, from: panels[0] });

function twoBars() {
  const bars = ref<Bar[]>([structuredClone(bar), { panels: ['x', 'y'], active: 'x' }]);
  const scope = effectScope();
  const tabs = scope.run(() => useChosenTabs(() => bars.value))!;
  return { bars, tabs, scope };
}
const layout = () => activate(createLayout(['a', 'b', 'c', 'd']), 'b');
const barsOf = (state: ReturnType<typeof layout>) =>
  groupsOf(state.root).map(({ panels }) => panels.join(''));
/** The bar of four tabs once some move along it. */
function along(panels: string[], to: Parameters<typeof placeAlong>[2]) {
  const now = layout();
  const index = placeAlong(['a', 'b', 'c', 'd'], panels, to);
  return barsOf(movePanels(now, panels, { kind: 'tab', groupId: 'g1', index }, panels[0]!))[0];
}
function mountBar(props: Record<string, unknown> = {}) {
  onA('MacIntel');
  return mountSuspended(MagiciansPanelTabs, {
    props: {
      tabs: ['a', 'b', 'c'].map((id) => ({ id, title: id, closable: true })),
      active: 'a',
      label: 'Editor',
      chosen: [],
      ...props,
    },
    attachTo: document.body,
  });
}

describe('howChosen()', () => {
  const held = { metaKey: false, ctrlKey: false, shiftKey: false };
  it('takes Command on a Mac, Control elsewhere, and Shift on both', () => {
    onA('MacIntel');
    expect(howChosen({ ...held, metaKey: true })).toBe('toggle');
    expect(howChosen({ ...held, ctrlKey: true })).toBe('only');
    onA('Win32');
    expect(howChosen({ ...held, ctrlKey: true })).toBe('toggle');
    expect(howChosen({ ...held, metaKey: true })).toBe('only');
    expect(howChosen({ ...held, shiftKey: true })).toBe('range');
  });
});

describe('choosing()', () => {
  it('adds a tab to the one that shows, and shows it', () => {
    expect(choosing(bar, NONE_CHOSEN, 'd', 'toggle')).toEqual({
      chosen: { panels: ['b', 'd'], from: 'd' },
      show: 'd',
    });
  });

  it('takes a tab off, and shows another chosen one where it showed', () => {
    const chosen = several('a', 'b', 'c');
    expect(choosing(bar, chosen, 'a', 'toggle').show).toBe('b');
    expect(choosing(bar, chosen, 'b', 'toggle')).toEqual({
      chosen: { panels: ['a', 'c'], from: 'c' },
      show: 'c',
    });
  });

  it('keeps the only tab chosen', () => {
    expect(choosing(bar, NONE_CHOSEN, 'b', 'toggle')).toEqual({ chosen: NONE_CHOSEN, show: 'b' });
  });

  it('takes every tab up to the click, either way, from where the range began', () => {
    const to = choosing(bar, NONE_CHOSEN, 'd', 'range');
    expect(to).toEqual({ chosen: { panels: ['b', 'c', 'd'], from: 'b' }, show: 'd' });
    expect(choosing({ ...bar, active: 'd' }, to.chosen, 'a', 'range').chosen.panels).toEqual([
      'a',
      'b',
    ]);
  });

  it('starts a range at the tab that shows, where the first of the last range has closed', () => {
    const chosen = { panels: ['gone', 'b', 'c'], from: 'gone' };
    expect(choosing(bar, chosen, 'd', 'range').chosen).toEqual({
      panels: ['b', 'c', 'd'],
      from: 'b',
    });
  });

  it('goes back to one tab at a plain click, and in a bar that shows none', () => {
    expect(choosing(bar, several('a', 'b'), 'a', 'only').chosen).toBe(NONE_CHOSEN);
    expect(choosing({ ...bar, active: null }, NONE_CHOSEN, 'a', 'toggle')).toEqual({
      chosen: NONE_CHOSEN,
      show: 'a',
    });
  });
});

describe('chosenIn() and actedOn()', () => {
  it('gives several in the order of the bar, and none without the tab that shows', () => {
    expect(chosenIn(bar, several('c', 'b'))).toEqual(['b', 'c']);
    expect(chosenIn(bar, several('c', 'd'))).toEqual([]);
    expect(chosenIn(bar, several('b', 'gone'))).toEqual([]);
    expect(chosenIn({ ...bar, active: null }, several('a', 'b'))).toEqual([]);
  });

  it('acts on all from one of them, and on any other tab alone', () => {
    expect(actedOn(bar, several('b', 'c'), 'c')).toEqual(['b', 'c']);
    expect(actedOn(bar, several('b', 'c'), 'd')).toEqual(['d']);
  });
});

describe('useChosenTabs()', () => {
  it('ends the choice as another tab comes in front, and does not bring it back', () => {
    const { bars, tabs, scope } = twoBars();
    bars.value[0]!.active = tabs.choose('c', 'toggle');
    expect(tabs.chosenIn(bars.value[0]!)).toEqual(['b', 'c']);
    expect(tabs.actedOn('b')).toEqual(['b', 'c']);
    expect(tabs.actedOn('gone')).toEqual(['gone']);
    bars.value[0]!.active = 'd';
    bars.value[0]!.active = 'c';
    expect(tabs.chosenIn(bars.value[0]!)).toEqual([]);
    scope.stop();
  });

  it('has several tabs in one bar at a time, and forgets a bar that goes', () => {
    const { bars, tabs, scope } = twoBars();
    bars.value[0]!.active = tabs.choose('c', 'toggle');
    bars.value[1]!.active = tabs.choose('y', 'range');
    expect(bars.value.map(tabs.chosenIn)).toEqual([[], ['x', 'y']]);
    bars.value.pop();
    expect(tabs.actedOn('x')).toEqual(['x']);
    scope.stop();
  });
});

describe('a move of several tabs', () => {
  it('goes along the bar, together and in order', () => {
    expect(along(['b', 'c'], 'left')).toBe('bcad');
    expect(along(['b', 'c'], 'right')).toBe('adbc');
    expect(along(['b', 'd'], 'start')).toBe('bdac');
    expect(along(['a', 'c'], 'end')).toBe('bdac');
    expect(along(['a'], 'left')).toBe('abcd');
    expect(along(['d'], 'right')).toBe('abcd');
  });

  it('keeps each pin where the place says nothing, and takes the pin of a row', () => {
    const pinned = pinTab(layout(), 'a');
    const start = movePanels(pinned, ['a', 'b'], { kind: 'tab', groupId: 'g1', index: 0 }, 'a');
    expect(start.pinned).toEqual(['a']);
    const row = { kind: 'tab', groupId: 'g1', index: 1, pinned: true } as const;
    expect(movePanels(pinned, ['b', 'c'], row, 'b').pinned).toEqual(['a', 'b', 'c']);
  });

  it('goes to another group, into a split and into a drawer', () => {
    const split = movePanels(
      layout(),
      ['b', 'd'],
      { kind: 'split', groupId: 'g1', side: 'right' },
      'b',
    );
    expect(barsOf(split)).toEqual(['ac', 'bd']);
    const [left, right] = groupsOf(split.root);
    expect(right!.active).toBe('b');
    expect(barsOf(movePanels(split, ['a', 'c'], { kind: 'tab', groupId: right!.id }, 'a'))).toEqual(
      ['bdac'],
    );
    expect(left!.id).toBe('g1');
    const drawn = movePanels(layout(), ['b', 'd'], { kind: 'drawer', edge: 'left' }, 'b');
    expect(drawn.drawers.left).toMatchObject({ panels: ['b', 'd'], active: 'b' });
  });

  it('goes along the bar of a window of its own', () => {
    let state = popOut(createLayout(['z', 'a', 'b', 'c']), 'a');
    state = joinWindow(joinWindow(state, 'b', 'a'), 'c', 'a');
    const moved = movePoppedAlong(state, ['a', 'b'], 'end', 'b');
    expect(poppedWindows(moved)).toMatchObject([{ tabs: ['c', 'a', 'b'], shows: 'b' }]);
    expect(poppedWindows(movePoppedAlong(moved, ['a', 'b'], 'left', 'a'))[0]!.tabs).toEqual([
      'a',
      'b',
      'c',
    ]);
  });
});

describe('a tab bar with several tabs chosen', () => {
  type Mounted = Awaited<ReturnType<typeof mountBar>>;
  const tab = (mounted: Mounted, id: string) => mounted.get(`[data-panel-tab=${id}] [role=tab]`);
  const click = async (mounted: Mounted, id: string, held = {}) => {
    await tab(mounted, id).trigger('mousedown', { button: 0, ...held });
    await tab(mounted, id).trigger('click', { detail: 1, ...held });
  };

  it('asks for a tab more by Command and a range by Shift, and shows neither by itself', async () => {
    const mounted = await mountBar();
    await click(mounted, 'b', { metaKey: true });
    await click(mounted, 'c', { shiftKey: true });
    expect(mounted.emitted('select')).toEqual([
      ['b', 'toggle'],
      ['c', 'range'],
    ]);
    expect(mounted.emitted('activate')).toBeUndefined();
  });

  it('marks each chosen tab, and goes back to one at a plain click on it', async () => {
    const mounted = await mountBar({ chosen: ['a', 'b'] });
    expect(mounted.get('[role=tablist]').attributes('aria-multiselectable')).toBe('true');
    expect(['a', 'b', 'c'].map((id) => tab(mounted, id).attributes('aria-selected'))).toEqual([
      'true',
      'true',
      'false',
    ]);
    expect(mounted.get('[data-panel-tab=b]').classes()).toContain('bg-accented!');
    await click(mounted, 'c');
    expect(mounted.emitted('select')).toBeUndefined();
    await click(mounted, 'b');
    expect(mounted.emitted('select')).toEqual([['b', 'only']]);
  });

  it('chooses by the keys, and moves the focus alone with Command and an arrow', async () => {
    const mounted = await mountBar();
    await tab(mounted, 'a').trigger('keydown', { key: 'ArrowRight', metaKey: true });
    expect(document.activeElement).toBe(tab(mounted, 'b').element);
    expect(mounted.emitted('activate')).toBeUndefined();
    await tab(mounted, 'b').trigger('keydown', { key: 'Enter', metaKey: true });
    await tab(mounted, 'b').trigger('keydown', { key: 'Enter', shiftKey: true });
    await tab(mounted, 'b').trigger('keydown', { key: 'Enter' });
    expect(mounted.emitted('select')).toEqual([
      ['b', 'toggle'],
      ['b', 'range'],
    ]);
  });

  it('goes back to one at Return or Space on a chosen tab, and shows any other', async () => {
    const mounted = await mountBar({ chosen: ['a', 'b'] });
    await tab(mounted, 'a').trigger('click', { detail: 0 });
    await tab(mounted, 'c').trigger('click', { detail: 0 });
    expect(mounted.emitted('select')).toEqual([['a', 'only']]);
    expect(mounted.emitted('activate')).toEqual([['c']]);
  });

  it('tells a screen reader how many are chosen, on each of them', async () => {
    const mounted = await mountBar({ chosen: ['a', 'b'] });
    expect(['a', 'c'].map((id) => tab(mounted, id).attributes('aria-description'))).toEqual([
      'One of 2 chosen tabs. Delete closes it.',
      'Delete closes it.',
    ]);
  });

  it('chooses nothing by the click that ends a drag, or on a tab that waits', async () => {
    const mounted = await mountBar({
      tabs: [
        { id: 'a', title: 'a' },
        { id: 'b', title: 'b', refused: 'It waits.' },
      ],
    });
    await click(mounted, 'b', { metaKey: true });
    document.documentElement.dataset.carrying = '';
    await click(mounted, 'a', { metaKey: true });
    expect(mounted.emitted('select')).toBeUndefined();
  });

  it('shows a tab at any click where the app has one chosen at a time', async () => {
    const mounted = await mountBar({ chosen: undefined });
    await click(mounted, 'b', { metaKey: true });
    expect(mounted.emitted('activate')).toEqual([['b']]);
    expect(mounted.emitted('select')).toBeUndefined();
    expect(mounted.get('[role=tablist]').attributes('aria-multiselectable')).toBeUndefined();
  });

  it('dims every tab that a drag carries', async () => {
    const mounted = await mountBar({ carried: ['a', 'c'] });
    const dim = ['a', 'b', 'c'].map((id) =>
      mounted.get(`[data-panel-tab=${id}]`).classes().includes('opacity-40'),
    );
    expect(dim).toEqual([true, false, true]);
  });
});
