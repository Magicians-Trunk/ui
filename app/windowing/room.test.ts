// @vitest-environment node
import { describe, expect, it } from 'vite-plus/test';
import { find, must } from './layout.ts';
import type { Drawer, Group, Layout, LayoutNode, Rect, Split } from './layout.ts';
import { leastOf } from './layout-lengths.ts';
import { computeRects, sizingOf } from './layout-rects.ts';
import type { Rects } from './layout-rects.ts';
import { dragEdge, resizeEdge, showGroupRoom, showRoom } from './layout-resize.ts';
import { collapse, restore } from './layout-fold.ts';

import { pixels } from './sizes.ts';

const { gutter, least: minPanel, row: strip } = pixels();
const sizing = sizingOf({}, {});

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

/** The layout with some of its parts folded by the person. */
function foldedIn(state: Layout, ...ids: string[]) {
  const next = structuredClone(state);
  for (const id of ids) {
    must(find(next, id)).node.collapsed = true;
  }
  return next;
}
const opens = (state: Layout) => computeRects(state, box(1000)).gutters.map((each) => each.opens);

describe('dragEdge()', () => {
  /** How far a drag goes for a folded group to have its least. */
  const opensAt = minPanel - strip;
  const abc = row(['a', 'b', 'c']);
  const at = box(1000);

  it.each([
    ['the left of it', 'b', 0, -1, 'a'],
    ['the right of it', 'b', 1, 1, 'c'],
    ['the end of the row', 'c', 1, -1, 'b'],
    ['the start of the row', 'a', 0, 1, 'b'],
  ])(
    'opens a folded group from %s once it has its least, and follows the pointer',
    (_, id, edge, way, giver) => {
      const state = foldedIn(abc, id);
      const before = widthOf(computeRects(state, at), giver);
      expect(dragEdge(state, 's', edge, way * (opensAt - 1), at)).toBe(state);
      for (const far of [opensAt, opensAt + 80]) {
        const rects = computeRects(dragEdge(state, 's', edge, way * far, at), at);
        expect(rects.strips).toEqual([]);
        expect(widthOf(rects, id)).toBe(strip + far);
        expect(widthOf(rects, giver)).toBe(before - far);
      }
      // No further than the least of the group that gives the room.
      const most = computeRects(dragEdge(state, 's', edge, way * 5000, at), at);
      expect(widthOf(most, giver)).toBe(minPanel);
      expect(widthOf(most, id)).toBe(before + strip - minPanel);
    },
  );

  it('moves nothing toward the folded group, or with no open group to give the room', () => {
    const state = foldedIn(abc, 'b');
    expect(dragEdge(state, 's', 0, 300, at)).toBe(state);
    expect(dragEdge(state, 's', 1, -300, at)).toBe(state);
    const ends = foldedIn(abc, 'a', 'b');
    expect(dragEdge(ends, 's', 0, -300, at)).toBe(ends);
    const last = foldedIn(abc, 'c');
    expect(dragEdge(last, 's', 2, -300, at)).toBe(last);
    expect(dragEdge(state, 'nope', 0, -300, at)).toBe(state);
    // A group at its least gives none, while another has room to spare.
    const least = resizeEdge(state, 's', 0, -5000, at);
    expect(dragEdge(least, 's', 0, -300, at)).toBe(least);
  });

  it('moves nothing in a split that is itself folded', () => {
    const inner = split('n', 'column', [group('b'), group('c', true)]);
    const state = foldedIn(layout(split('s', 'row', [group('a'), inner])), 'n');
    expect(dragEdge(state, 'n', 0, -300, at)).toBe(state);
  });

  it('resizes two open groups as an edge between them does', () => {
    expect(dragEdge(abc, 's', 0, 50, at)).toEqual(resizeEdge(abc, 's', 0, 50, at));
  });

  it('moves nothing between two open groups short of their least, where none folds by itself', () => {
    const state = row(['a', 'b', 'c', 'd']);
    const fit = { room: { fold: false } };
    expect(computeRects(state, box(500), fit).strips).toEqual([]);
    expect(dragEdge(state, 's', 1, 20, box(500), fit)).toBe(state);
  });

  it('opens a folded split down a column, and the last of a split drawn with all of it folded', () => {
    const inner = split('n', 'row', [group('b'), group('c')]);
    const state = foldedIn(layout(split('s', 'column', [group('a'), inner])), 'a', 'n');
    // With both folded, the last is drawn open, and gives the room.
    const rects = computeRects(dragEdge(state, 's', 0, 200, at), at);
    expect(rects.strips).toEqual([]);
    expect(must(rects.nodes.a).h).toBe(strip + 200);
    expect(must(rects.nodes.n).h).toBe(at.h - gutter - strip - 200);
  });

  it('folds the group that gives the room, where the window has too little for both', () => {
    const state = row(['a', 'b', 'c', 'd']);
    const small = box(500);
    expect(squeezedIds(computeRects(state, small))).toEqual(['c', 'd']);
    expect(dragEdge(state, 's', 1, 1 - opensAt, small)).toBe(state);
    const opened = dragEdge(state, 's', 1, -opensAt, small);
    const rects = computeRects(opened, small);
    expect(stripIds(rects)).toEqual(['b', 'd']);
    expect([widthOf(rects, 'a'), widthOf(rects, 'c')]).toEqual([205, 205]);
    expect(must(find(opened, 'b')).node.collapsed).toBe(true);
    // The group between them, folded for want of room, stays folded for the one dragged open.
    const last = computeRects(dragEdge(state, 's', 2, -opensAt, small), small);
    expect(stripIds(last)).toEqual(['b', 'c']);
  });

  it('never folds the kept group or a split for it, nor any where none folds by itself', () => {
    const state = foldedIn(row(['a', 'b']), 'b');
    const small = box(300);
    expect(stripIds(computeRects(dragEdge(state, 's', 0, -opensAt, small), small))).toEqual(['a']);
    for (const room of [{ keep: 'a' }, { fold: false }]) {
      expect(dragEdge(state, 's', 0, -5000, small, { room })).toBe(state);
      expect(computeRects(state, small, { room }).gutters[0]!.opens).toBe(false);
    }
    const inner = split('n', 'column', [group('x'), group('y')]);
    const nested = layout(split('s', 'row', [inner, group('b')]));
    expect(squeezedIds(computeRects(nested, small))).toEqual(['b']);
    expect(dragEdge(nested, 's', 0, -5000, small)).toBe(nested);
  });

  it('opens nothing while the kept group is short of room itself', () => {
    const inner = split('n', 'row', [group('x'), group('y')]);
    const state = layout(split('s', 'column', [inner, group('page'), group('b', true)]));
    const low: Rect = { x: 0, y: 0, w: 1000, h: 450 };
    const fit = { room: { keep: 'page' }, rows: ({ id }: Group) => (id === 'page' ? 25 : 0) };
    expect(squeezedIds(computeRects(state, low, fit))).toEqual(['page']);
    expect(dragEdge(state, 's', 1, -opensAt, low, fit)).toBe(state);
  });

  it('says which edges a drag opens a folded group at', () => {
    expect(opens(abc)).toEqual([false, false]);
    expect(opens(foldedIn(abc, 'c'))).toEqual([false, true]);
    expect(opens(foldedIn(abc, 'b'))).toEqual([true, true]);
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

  it('opens the drawer that holds the panel, and folds nothing for it', () => {
    const state = row(['a', 'b']);
    state.drawers.left = { ...drawer(), panels: ['p'], active: 'p' };
    const shown = showRoom(state, 'p', box(200));
    expect(shown.drawers.left.open).toBe(true);
    expect(shown.root).toEqual(state.root);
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

/** Two side bars round an editor area. */
const three = () => row(['left', 'editor', 'right'], [20, 50, 30]);

describe('a folded part, in a window where one group grows', () => {
  const WIDE = box(1000);
  const fit = { grows: ({ id }: Group) => id === 'editor' };
  const at = (state: Layout) => {
    const rects = computeRects(state, WIDE, fit);
    return Object.fromEntries(['left', 'editor', 'right'].map((id) => [id, widthOf(rects, id)]));
  };

  it('gives its room to that group, and the others keep their lengths', () => {
    const state = three();
    const before = at(state);
    for (const [folds, stays] of [
      ['right', 'left'],
      ['left', 'right'],
    ] as const) {
      const folded = at(collapse(state, folds));
      expect(folded[stays]).toBe(before[stays]);
      expect(folded[folds]).toBe(strip);
      expect(folded.editor).toBe(before.editor! + before[folds]! - strip);
      expect(at(restore(collapse(state, folds), folds))).toEqual(before);
    }
  });

  it('does so too where it folds for want of room', () => {
    const state = row(['editor', 'left', 'right'], [40, 30, 30]);
    const least = 3 * minPanel + 2 * gutter;
    const rects = computeRects(state, box(least - 1), fit);
    expect(squeezedIds(rects)).toEqual(['right']);
    expect(widthOf(rects, 'editor')).toBeGreaterThan(widthOf(rects, 'left'));
  });

  it('shares its room among the others where the one that grows is folded', () => {
    const before = at(three());
    const folded = at(collapse(three(), 'editor'));
    expect(folded.left).toBeGreaterThan(before.left!);
    expect(folded.right).toBeGreaterThan(before.right!);
  });

  it('keeps the others at their lengths for a part smaller than its strip', () => {
    const state = row(['left', 'editor', 'right'], [40, 59, 1]);
    const folded = collapse(state, 'right');
    const shared = 1000 - 2 * gutter;
    expect(at(folded).left).toBe(Math.round(shared * 0.4));
    const moved = at(resizeEdge(folded, 's', 0, 50, WIDE, fit));
    expect(moved.left).toBe(at(folded).left! + 50);
    expect(moved.editor).toBe(at(folded).editor! - 50);
  });

  it('opens at its own length again after a drag of the edge between the others', () => {
    const before = at(three());
    const folded = collapse(three(), 'right');
    const moved = resizeEdge(folded, 's', 0, 60, WIDE, fit);
    expect(at(moved)).toEqual({
      left: before.left! + 60,
      editor: at(folded).editor! - 60,
      right: strip,
    });
    expect(at(restore(moved, 'right'))).toEqual({
      left: before.left! + 60,
      editor: before.editor! - 60,
      right: before.right,
    });
  });

  it('opens smaller only while a drag leaves it too little room', () => {
    const before = at(three());
    const folded = collapse(three(), 'right');
    const moved = resizeEdge(folded, 's', 0, 5000, WIDE, fit);
    expect(at(moved).editor).toBe(minPanel);
    const open = at(restore(moved, 'right'));
    const left = 1000 - 2 * gutter - 2 * minPanel;
    expect(open).toEqual({ left, editor: minPanel, right: minPanel });
    const back = resizeEdge(moved, 's', 0, before.left! - at(moved).left!, WIDE, fit);
    expect(at(restore(back, 'right'))).toEqual(before);
  });

  it('opens by a drag of its edge, and takes the room from that group', () => {
    const before = at(three());
    const dragged = dragEdge(collapse(three(), 'right'), 's', 1, -200, WIDE, fit);
    const open = at(dragged);
    expect(open.left).toBe(before.left);
    expect(open.right).toBe(strip + 200);
    expect(open.editor).toBe(before.editor! + before.right! - open.right!);
  });
});
