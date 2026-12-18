// @vitest-environment node
import { describe, expect, it } from 'vite-plus/test';
import { find, must } from '../../app/windowing/layout.ts';
import type { Drawer, Group, Layout, LayoutNode, Rect, Split } from '../../app/windowing/layout.ts';
import { leastOf } from '../../app/windowing/layout-lengths.ts';
import { computeRects, sizingOf } from '../../app/windowing/layout-rects.ts';
import type { Rects } from '../../app/windowing/layout-rects.ts';
import { resizeEdge, showGroupRoom, showRoom } from '../../app/windowing/layout-drag.ts';

import { pixels } from '../../app/windowing/sizes.ts';

const { gutter, least: minPanel, row: strip } = pixels();
const sizing = sizingOf();

const group = (id: string, collapsed = false): Group => ({
  type: 'group',
  id,
  panels: [`${id}-panel`],
  active: `${id}-panel`,
  collapsed,
});
const split = (id: string, dir: Split['dir'], children: LayoutNode[], sizes?: number[]): Split => ({
  type: 'split',
  id,
  dir,
  children,
  sizes: sizes ?? children.map(() => 1),
  collapsed: false,
});
const drawer = (): Drawer => ({ panels: [], active: null, open: false, size: 300 });
const layout = (root: LayoutNode): Layout => ({
  nextId: 100,
  root,
  drawers: { left: drawer(), right: drawer(), bottom: drawer() },
  popped: [],
});
const row = (ids: string[], sizes?: number[]) =>
  layout(
    split(
      's',
      'row',
      ids.map((id) => group(id)),
      sizes,
    ),
  );
const box = (w: number): Rect => ({ x: 0, y: 0, w, h: 600 });
/** The layout's root, which every layout here has as a split. */
function rootOf(state: Layout): Split {
  if (state.root.type !== 'split') {
    throw new Error('Not a split');
  }
  return state.root;
}

const widthOf = (rects: Rects, id: string) => must(rects.nodes[id]).w;
const stripIds = (rects: Rects) => rects.strips.map(({ id }) => id).toSorted();
const squeezedIds = (rects: Rects) =>
  rects.strips
    .filter((each) => each.squeezed)
    .map(({ id }) => id)
    .toSorted();

/** Every node drawn inside the box, and each split's children and edges, which fill it end to end. */
function fills(rects: Rects, state: Layout) {
  const { x, w } = rects.box;
  for (const rect of Object.values(rects.nodes)) {
    expect(rect.x).toBeGreaterThanOrEqual(x);
    expect(rect.x + rect.w).toBeLessThanOrEqual(x + w);
  }
  const root = rootOf(state);
  const drawn = root.children.reduce((sum, child) => sum + widthOf(rects, child.id), 0);
  const edges = rects.gutters
    .filter(({ splitId }) => splitId === root.id)
    .reduce((sum, each) => sum + each.rect.w, 0);
  expect(drawn + edges).toBeCloseTo(w);
}

describe('leastOf()', () => {
  it('is a panel for a group, a strip for a folded node, and what a split needs for its children', () => {
    expect(leastOf(group('a'), 'row', sizing)).toBe(minPanel);
    expect(leastOf(group('a', true), 'row', sizing)).toBe(strip);
    // Across a split, the widest of its children. Along it, one group open and the rest strips.
    expect(leastOf(split('c', 'column', [group('a'), group('b')]), 'row', sizing)).toBe(minPanel);
    expect(leastOf(split('r', 'row', [group('a'), group('b')]), 'row', sizing)).toBe(
      gutter + minPanel + strip,
    );
    // A folded child stays its strip across a split.
    expect(leastOf(split('c', 'column', [group('a', true), group('b')]), 'row', sizing)).toBe(
      minPanel,
    );
    // A split open inside one leaves the room for its own panel, so no group need stay open.
    const nested = split('r', 'row', [group('a'), split('n', 'row', [group('b'), group('c')])]);
    expect(leastOf(nested, 'row', sizing)).toBe(gutter + strip + (gutter + minPanel + strip));
  });
});

describe('a window short of room', () => {
  it('folds the groups it has no room for into strips, from the end, and draws none below a panel', () => {
    const state = row(['a', 'b', 'c', 'd']);
    const rects = computeRects(state, box(500));
    expect(squeezedIds(rects)).toEqual(['c', 'd']);
    // Two panels of 205 pixels, two strips of 36 and three edges of 6: 500 pixels.
    expect(widthOf(rects, 'a')).toBe(205);
    expect(widthOf(rects, 'b')).toBe(205);
    expect(widthOf(rects, 'c')).toBe(strip);
    expect(rects.panels['c-panel']).toMatchObject({ visible: false, place: 'collapsed' });
    // No edge moves a folded group.
    expect(rects.gutters.map(({ enabled }) => enabled)).toEqual([true, false, false]);
    fills(rects, state);
  });

  it('opens them again as the room comes back', () => {
    const state = row(['a', 'b', 'c', 'd']);
    const rects = computeRects(state, box(1000));
    expect(rects.strips).toEqual([]);
    expect(rects.groups).toHaveLength(4);
  });

  it('folds the kept group last, and never by weight', () => {
    const state = row(['a', 'b', 'c', 'd']);
    expect(squeezedIds(computeRects(state, box(500), { room: { keep: 'd' } }))).toEqual(['b', 'c']);
    const weighed = row(['a', 'b', 'c', 'd'], [1, 3, 3, 3]);
    expect(squeezedIds(computeRects(weighed, box(500)))).toEqual(['c', 'd']);
  });

  it('folds nothing when told not to, and draws the groups narrower instead', () => {
    const state = row(['a', 'b', 'c', 'd']);
    const rects = computeRects(state, box(500), { room: { fold: false } });
    expect(rects.strips).toEqual([]);
    expect(['a', 'b', 'c', 'd'].map((id) => widthOf(rects, id))).toEqual([121, 121, 120, 120]);
    fills(rects, state);
  });

  it('folds the group beside a split, never the split, which makes room inside itself', () => {
    const state = layout(
      split('s', 'row', [group('a'), split('n', 'row', [group('b'), group('c')])]),
    );
    const rects = computeRects(state, box(300));
    expect(squeezedIds(rects)).toEqual(['a', 'c']);
    expect(widthOf(rects, 'n')).toBe(300 - gutter - strip);
    expect(widthOf(rects, 'b')).toBe(300 - gutter - strip - gutter - strip);
  });

  it('draws the last child open when every one is folded, as something has to fill the space', () => {
    const state = layout(split('s', 'row', [group('a', true), group('b', true)]));
    const rects = computeRects(state, box(800));
    expect(stripIds(rects)).toEqual(['a']);
    expect(rects.groups.map(({ id }) => id)).toEqual(['b']);
    expect(widthOf(rects, 'b')).toBe(800 - gutter - strip);
  });

  it('gives the one group left open what there is, short of room for even one panel', () => {
    const state = row(['a', 'b']);
    const rects = computeRects(state, box(200));
    expect(squeezedIds(rects)).toEqual(['b']);
    expect(widthOf(rects, 'a')).toBe(200 - gutter - strip);
  });

  it('draws nothing past a window too small for its strips and edges', () => {
    const state = row(['a', 'b', 'c']);
    const rects = computeRects(state, box(30));
    expect(squeezedIds(rects)).toEqual(['b', 'c']);
    expect(widthOf(rects, 'a')).toBe(0);
    expect(widthOf(rects, 'b')).toBe(30 - gutter);
    expect(widthOf(rects, 'c')).toBe(0);
    fills(rects, state);
  });

  it('fills a window of part pixels exactly', () => {
    const state = row(['a', 'b', 'c']);
    const rects = computeRects(state, box(1000.5));
    expect(['a', 'b', 'c'].map((id) => widthOf(rects, id))).toEqual([329.5, 330, 329]);
    fills(rects, state);
  });

  it('weighs a child with no weight worth reading as one', () => {
    const state = row(['a', 'b'], [Number.NaN, 1]);
    const rects = computeRects(state, box(1006));
    expect([widthOf(rects, 'a'), widthOf(rects, 'b')]).toEqual([500, 500]);
  });
});

describe('resizeEdge() short of room', () => {
  it('refuses an edge beside a group folded for want of room, or between two short of their least', () => {
    const state = row(['a', 'b', 'c', 'd']);
    expect(resizeEdge(state, 's', 1, 20, box(500))).toBe(state);
    expect(resizeEdge(state, 's', 1, 20, box(500), { room: { fold: false } })).toBe(state);
    // With room for every panel again, the same edge moves.
    expect(resizeEdge(state, 's', 1, 20, box(700))).not.toBe(state);
  });

  it('keeps the weight of a group folded for want of room, to open at it again', () => {
    const state = row(['a', 'b', 'c', 'd']);
    const moved = resizeEdge(state, 's', 0, 10, box(500));
    const sizes = rootOf(moved).sizes;
    expect(sizes[2]).toBe(1);
    expect(sizes[3]).toBe(1);
    const rects = computeRects(moved, box(500));
    expect([widthOf(rects, 'a'), widthOf(rects, 'b')]).toEqual([215, 195]);
  });

  it('moves no further than the least a split beside it is drawn at', () => {
    const state = layout(
      split('s', 'row', [group('a'), split('n', 'row', [group('b'), group('c')])]),
    );
    const moved = resizeEdge(state, 's', 0, 5000, box(1000));
    const rects = computeRects(moved, box(1000));
    expect(widthOf(rects, 'n')).toBe(gutter + minPanel + strip);
    expect(squeezedIds(rects)).toEqual(['c']);
  });

  it('reads a weight not worth reading as one', () => {
    const state = row(['a', 'b'], [Number.NaN, 1]);
    const sizes = rootOf(resizeEdge(state, 's', 0, 0, box(1006))).sizes;
    expect(sizes.every(Number.isFinite)).toBe(true);
  });
});

describe('showGroupRoom()', () => {
  it('shows a group the person folded, making room as showRoom does, from the end', () => {
    const folded = layout(
      split('s', 'row', [group('a'), group('b'), group('c'), group('d', true)]),
    );
    const shown = showGroupRoom(folded, 'd', box(500));
    expect(computeRects(shown, box(500)).groups.map(({ id }) => id)).toContain('d');
    expect(stripIds(computeRects(shown, box(2000)))).toEqual(['b', 'c']);
    expect(showGroupRoom(row(['a', 'b']), 'b', box(1000))).toEqual(row(['a', 'b']));
  });

  it('only unfolds a group with no tab, or a split, which hold no tab to make room for', () => {
    const empty: Group = { ...group('b', true), panels: [], active: null, lasting: true };
    const shown = showGroupRoom(layout(split('s', 'row', [group('a'), empty])), 'b', box(1000));
    expect(must(find(shown, 'b')).node.collapsed).toBe(false);
    const folded = layout({ ...split('s', 'row', [group('a'), group('b')]), collapsed: true });
    expect(must(find(showGroupRoom(folded, 's', box(1000)), 's')).node.collapsed).toBe(false);
  });
});

describe('showRoom()', () => {
  it('shows a panel folded for want of room, folding the groups beside it from the end', () => {
    const state = row(['a', 'b', 'c', 'd']);
    const shown = showRoom(state, 'd-panel', box(500));
    const rects = computeRects(shown, box(500));
    expect(rects.panels['d-panel']?.visible).toBe(true);
    expect(widthOf(rects, 'd')).toBeGreaterThanOrEqual(minPanel);
    // When the person folds them, they stay folded as the window widens.
    expect(stripIds(computeRects(shown, box(2000)))).toEqual(['b', 'c']);
  });

  it('never folds the kept group to make room', () => {
    const state = row(['a', 'b', 'c', 'd']);
    const shown = showRoom(state, 'd-panel', box(500), { room: { keep: 'b' } });
    expect(stripIds(computeRects(shown, box(2000)))).toEqual(['a', 'c']);
  });

  it('shows a panel there is room for as activate does', () => {
    const state = row(['a', 'b']);
    expect(showRoom(state, 'b-panel', box(1000))).toEqual(state);
  });

  it('leaves the panel folded when only the kept group could make room', () => {
    const state = row(['a', 'b']);
    const shown = showRoom(state, 'b-panel', box(200), { room: { keep: 'a' } });
    expect(shown).toEqual(state);
    expect(squeezedIds(computeRects(shown, box(200), { room: { keep: 'a' } }))).toEqual(['b']);
  });
});
