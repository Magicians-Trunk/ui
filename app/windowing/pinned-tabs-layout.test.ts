/** Pinned tabs in the layout: their place, and the moves that pin and unpin. */
import { describe, expect, it } from 'vite-plus/test';
import { moveGroup } from './layout-commands.ts';
import { dropTargetAt } from './layout-drag.ts';
import { leastOf } from './layout-lengths.ts';
import { computeRects, sizingOf } from './layout-rects.ts';
import { metrics, pixels } from './sizes.ts';
import { checkLayout } from './layout-check.ts';
import { isPinned, pinnedAs, pinTab, unpinnedOf, unpinTab } from './layout-pins.ts';
import { dockOwn, popOut, popOutOwn } from './layout-popped.ts';
import { joinWindow, poppedWindows } from './layout-popped-windows.ts';
import { openPreview } from './layout-preview.ts';
import { addBeside, createLayout, groupsOf, locate, movePanel, removePanel } from './layout.ts';
import type { Layout } from './layout.ts';

const tabsIn = (layout: Layout, at = 0) => groupsOf(layout.root)[at]!.panels;
/** Tabs a, b, c and d, with d and then c pinned. */
const pinned = () => pinTab(pinTab(createLayout(['a', 'b', 'c', 'd']), 'd'), 'c');
const inGroup = (index?: number) => ({ kind: 'tab', groupId: 'g1', index }) as const;

describe('a pin', () => {
  it('puts a tab after the last pinned one, and changes nothing of a layout before it', () => {
    const before = createLayout(['a', 'b', 'c', 'd']);
    const layout = pinTab(pinTab(before, 'd'), 'c');
    expect(tabsIn(layout)).toEqual(['d', 'c', 'a', 'b']);
    expect(unpinnedOf(layout, tabsIn(layout))).toEqual(['a', 'b']);
    expect(before).toEqual(createLayout(['a', 'b', 'c', 'd']));
  });

  it('goes on the tabs that a list names, as far as they are there, and on no other', () => {
    const away = popOutOwn(popOut(pinned(), 'a'), 'e', 'g1');
    const layout = pinnedAs(away, ['e', 'gone', 'b']);
    expect(layout.pinned).toEqual(['e', 'b']);
    expect(tabsIn(layout)).toEqual(['b', 'd', 'c']);
    expect(pinnedAs(layout, []).pinned).toBeUndefined();
  });

  it('goes as the tab is unpinned, which stands first among the others', () => {
    const layout = unpinTab(pinned(), 'd');
    expect(tabsIn(layout)).toEqual(['c', 'd', 'a', 'b']);
    expect(layout.pinned).toEqual(['c']);
    expect(unpinTab(layout, 'c')).not.toHaveProperty('pinned');
  });

  it('changes nothing for a tab that has one, that has none to lose, or that is not there', () => {
    const layout = pinned();
    expect(pinTab(layout, 'c')).toBe(layout);
    expect(pinTab(layout, 'gone')).toBe(layout);
    expect(unpinTab(layout, 'a')).toBe(layout);
  });

  it('keeps a preview', () => {
    const layout = pinTab(openPreview(createLayout(['a']), 'g1', 'b'), 'b');
    expect(groupsOf(layout.root)[0]).toMatchObject({ panels: ['b', 'a'] });
    expect(groupsOf(layout.root)[0]!.preview).toBeUndefined();
  });

  it('goes with its tab', () => {
    expect(removePanel(pinned(), 'd').pinned).toEqual(['c']);
  });

  it('comes back with a kept layout, and a layout from before pins is read as it was', () => {
    expect(checkLayout(pinned())).toEqual(pinned());
    expect(checkLayout(createLayout(['a']))).toEqual(createLayout(['a']));
  });
});

describe('a new tab', () => {
  it('opens past the pinned ones, beside a pinned tab that shows', () => {
    expect(tabsIn(addBeside(pinned(), 'new', 'd'))).toEqual(['d', 'c', 'new', 'a', 'b']);
    const shows = { ...pinned(), root: { ...groupsOf(pinned().root)[0]!, active: 'd' } };
    expect(tabsIn(openPreview(shows, 'g1', 'new'))).toEqual(['d', 'c', 'new', 'a', 'b']);
  });
});

describe('a move', () => {
  it.each([
    { does: 'in among the pinned pins', panel: 'b', index: 1, tabs: 'dbca', isNow: true },
    { does: 'right after the last pinned leaves it so', panel: 'b', index: 2, tabs: 'dcba' },
    { does: 'past the last pinned unpins', panel: 'd', index: 3, tabs: 'cadb' },
    { does: 'among the pinned keeps the pin', panel: 'd', index: 2, tabs: 'cdab', isNow: true },
  ])('$does', ({ panel, index, tabs, isNow = false }) => {
    const layout = movePanel(pinned(), panel, inGroup(index));
    expect(tabsIn(layout).join('')).toBe(tabs);
    expect(isPinned(layout, panel)).toBe(isNow);
  });

  it('to another group keeps the pin, and stands with the pinned there', () => {
    const split = movePanel(pinned(), 'd', { kind: 'split', groupId: 'g1', side: 'right' });
    expect(tabsIn(split, 1)).toEqual(['d']);
    expect(isPinned(split, 'd')).toBe(true);
    expect(tabsIn(movePanel(split, 'd', inGroup()))).toEqual(['c', 'd', 'a', 'b']);
  });

  it('of a whole group puts its pinned tabs with those of the other', () => {
    const split = movePanel(pinned(), 'd', { kind: 'split', groupId: 'g1', side: 'right' });
    const from = groupsOf(split.root)[1]!.id;
    expect(tabsIn(moveGroup(split, from, inGroup()))).toEqual(['c', 'd', 'a', 'b']);
  });

  it('to a drawer keeps the pin', () => {
    const drawn = movePanel(movePanel(pinned(), 'a', { kind: 'drawer', edge: 'left' }), 'd', {
      kind: 'drawer',
      edge: 'left',
    });
    expect(locate(drawn, 'd')?.holder.panels).toEqual(['d', 'a']);
  });
});

const tabsOut = (layout: Layout) => poppedWindows(layout).map(({ tabs }) => tabs.join(''));
/** The window of a, with b, and a second window with d, which is pinned. */
const out = () => popOut(joinWindow(popOut(pinned(), 'a'), 'b', 'a'), 'd');

describe('a window of its own', () => {
  it('keeps the pin of a tab that goes there and comes back', () => {
    expect(out().pinned).toEqual(['d', 'c']);
    const back = popOutOwn(dockOwn(out(), 'd'), 'd', 'g1');
    expect(isPinned(back, 'd')).toBe(true);
  });

  it('has its pinned tabs first, by a pin and by a move', () => {
    expect(tabsOut(joinWindow(out(), 'd', 'a'))).toEqual(['dab']);
    const both = pinTab(out(), 'b');
    expect(tabsOut(both)).toEqual(['ba', 'd']);
    expect(tabsOut(unpinTab(both, 'b'))).toEqual(['ba', 'd']);
    const past = joinWindow(both, 'd', 'a', { index: 2 });
    expect(tabsOut(past)).toEqual(['bad']);
    expect(isPinned(past, 'd')).toBe(false);
    expect(isPinned(joinWindow(both, 'c', 'a', { index: 0 }), 'c')).toBe(true);
  });
});

describe('the place of a pinned tab in the window', () => {
  const box = { x: 0, y: 0, w: 1000, h: 600 };
  const { row, shrunkTab, rowControls } = pixels();
  const drawn = (look = {}, layout = pinned()) => computeRects(layout, box, { pinned: look });
  const widths = (look = {}) => drawn(look).groups[0]!.tabs.map(({ rect }) => rect.w);

  it('is as wide as the others, or as its size says, and the others share the rest', () => {
    expect(new Set(widths()).size).toBe(1);
    const other = Math.min(pixels().maxTab, (box.w - rowControls - 2 * shrunkTab) / 2);
    expect(widths({ size: 'shrink' })).toEqual([shrunkTab, shrunkTab, other, other]);
    expect(widths({ size: 'compact' })[0]).toBe(Math.round(metrics.compactTab * 16));
  });

  it('is in a row of its own, which the page under the bar leaves room for', () => {
    const { tabs, strip, body } = drawn({ ownRow: true }).groups[0]!;
    expect(tabs.map(({ rect }) => rect.y)).toEqual([0, 0, row, row]);
    expect([strip.h, body.y, body.h]).toEqual([2 * row, 2 * row, box.h - 2 * row]);
    const plain = drawn({ ownRow: true }, createLayout(['a'])).groups[0]!;
    expect(plain.strip.h).toBe(row);
  });

  it('adds its row to the least height of a group as tall as its content', () => {
    const group = groupsOf(pinned().root)[0]!;
    const least = (layout: Layout, look = {}) =>
      leastOf(group, 'column', sizingOf({ height: () => 5, pinned: look }, layout));
    expect(least(pinned())).toBe(5 * 16);
    expect(least(pinned(), { ownRow: true })).toBe(5 * 16 + row);
  });

  /** What a drop of `panel` at a point does. */
  const dropped = (panel: string, x: number, y: number, look = {}, layout = pinned()) => {
    const target = dropTargetAt(layout, drawn(look, layout), panel, x, y)!.target;
    return movePanel(layout, panel, target);
  };

  it('pins a tab dropped on the row of the pinned, and unpins one dropped on the other', () => {
    const own = { ownRow: true };
    const pins = dropped('a', box.w - 1, row / 2, own);
    expect([tabsIn(pins).join(''), pins.pinned]).toEqual(['dcab', ['d', 'c', 'a']]);
    const unpins = dropped('c', 0, row * 1.5, own);
    expect([tabsIn(unpins).join(''), unpins.pinned]).toEqual(['dcab', ['d']]);
  });

  it('finds a drop among the pinned tabs, also where the others scroll under them', () => {
    const scrolled = drawn();
    const group = scrolled.groups[0]!;
    group.tabs = group.tabs.map((tab, at) =>
      at < 2 ? tab : { ...tab, rect: { ...tab.rect, x: tab.rect.x - 300 } },
    );
    const hit = dropTargetAt(pinned(), scrolled, 'b', 1, 5)!;
    expect(hit.target).toMatchObject({ index: 0 });
    const all = pinTab(createLayout(['a']), 'a');
    const end = dropTargetAt(all, drawn({}, all), 'z', box.w - 1, 5)!;
    expect(end.target).toMatchObject({ index: 1 });
  });
});
