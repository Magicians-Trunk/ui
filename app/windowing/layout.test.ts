// @vitest-environment node
import { describe, expect, it } from 'vite-plus/test';
import {
  activate,
  addBeside,
  addPanel,
  allPanels,
  createLayout,
  locate,
  movePanel,
  must,
  openDrawer,
  removePanel,
  setDrawer,
  unfoldAround,
} from './layout.ts';
import { FOLD_REFUSED, canCollapse, collapse, foldOf, restore } from './layout-fold.ts';
import type { Group, Layout, LayoutNode, Rect, Side, Split } from './layout.ts';
import { computeRects } from './layout-rects.ts';
import { flip, referenceNode } from './layout-commands.ts';
import { checkLayout } from './layout-check.ts';
import { pixels } from './sizes.ts';
import { dropTargetAt } from './layout-drag.ts';
import { evenEdge, resizeDrawer, resizeEdge } from './layout-resize.ts';

const box: Rect = { x: 76, y: 76, w: 1100, h: 700 };
const base = () => createLayout(['a', 'b', 'c']);
const rectsOf = (state: Layout, bars?: ReadonlySet<string>) => computeRects(state, box, { bars });
/** The sizes in pixels at the browser's own rem. */
const metrics = pixels();
const ids = (state: Layout) => allPanels(state).toSorted();
function split(state: Layout): Split {
  if (state.root.type !== 'split') {
    throw new Error('Not a split');
  }
  return state.root;
}
function child(state: Layout, index: number): Group {
  const found = split(state).children[index];
  if (found?.type !== 'group') {
    throw new Error('Not a group');
  }
  return found;
}
function inner(state: Layout) {
  const found = split(state).children[1];
  if (found?.type !== 'split') {
    throw new Error('Not a split');
  }
  return found;
}
function tabsOf(state: Layout) {
  if (state.root.type !== 'group') {
    throw new Error('Not a group');
  }
  return state.root.panels;
}
const at = (state: Layout, panel: string, x: number, y: number) =>
  dropTargetAt(state, rectsOf(state), panel, x, y);
const bodyOf = (state: Layout) => must(rectsOf(state).groups[0]).body;
const nodes = (state: Layout) => rectsOf(state).nodes;
/** `b` split off to the right of the rest. */
function beside() {
  const start = base();
  return movePanel(start, 'b', { kind: 'split', groupId: start.root.id, side: 'right' });
}

function noOverlap(rects: Rect[]) {
  rects.forEach((a, i) => {
    for (const b of rects.slice(i + 1)) {
      const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
      expect(apart).toBe(true);
    }
  });
}

describe('createLayout()', () => {
  it('is one group of tabs, the first active, and empty drawers', () => {
    const rects = rectsOf(base());
    expect(rects.groups).toHaveLength(1);
    expect(['a', 'b', 'c'].map((p) => rects.panels[p]?.visible)).toEqual([true, false, false]);
    expect(rects.drawers).toEqual({});
  });

  it('can start empty', () => {
    expect(createLayout().root).toMatchObject({ panels: [], active: null });
  });
});

describe('operations', () => {
  it('never change the state passed in', () => {
    const state = base();
    const before = JSON.stringify(state);
    movePanel(state, 'b', { kind: 'split', groupId: state.root.id, side: 'right' });
    activate(state, 'c');
    addBeside(state, 'd', 'a');
    removePanel(state, 'a');
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe('movePanel()', () => {
  it.each<[Side, 'row' | 'column', string]>([
    ['left', 'row', 'b'],
    ['right', 'row', 'a'],
    ['top', 'column', 'b'],
    ['bottom', 'column', 'a'],
  ])('splits on the %s, putting the panel on that side', (side, dir, first) => {
    const start = base();
    const state = movePanel(start, 'b', { kind: 'split', groupId: start.root.id, side });
    expect(split(state)).toMatchObject({ type: 'split', dir });
    expect(child(state, 0).panels).toContain(first);
    expect(ids(state)).toEqual(['a', 'b', 'c']);
  });

  it('adds a sibling, not a nest, beside a split of the same direction', () => {
    let state = beside();
    state = movePanel(state, 'c', { kind: 'split', groupId: child(state, 1).id, side: 'right' });
    expect(split(state).children).toHaveLength(3);
  });

  it('nests a split of the other direction, and flattens it when it matches again', () => {
    let state = beside();
    state = movePanel(state, 'c', { kind: 'split', groupId: child(state, 1).id, side: 'bottom' });
    expect(inner(state).dir).toBe('column');
    state = flip(state, inner(state).id);
    expect(split(state).children).toHaveLength(3);
    expect(split(state).sizes.reduce((a, b) => a + b, 0)).toBeCloseTo(2);
  });

  it('removes an emptied group and unwraps its split', () => {
    let state = beside();
    state = movePanel(state, 'b', { kind: 'tab', groupId: child(state, 0).id, index: 1 });
    expect(state.root).toMatchObject({ type: 'group', panels: ['a', 'b', 'c'], active: 'b' });
  });

  it('changes nothing for a split on its own lone group', () => {
    const state = createLayout(['a']);
    const target = { kind: 'split', groupId: state.root.id, side: 'left' } as const;
    expect(movePanel(state, 'a', target)).toBe(state);
  });

  it('reorders tabs in a group, past or before where the tab was', () => {
    const state = base();
    const groupId = state.root.id;
    expect(tabsOf(movePanel(state, 'a', { kind: 'tab', groupId, index: 2 }))).toEqual([
      'b',
      'a',
      'c',
    ]);
    expect(tabsOf(movePanel(state, 'c', { kind: 'tab', groupId, index: 0 }))).toEqual([
      'c',
      'a',
      'b',
    ]);
    expect(tabsOf(movePanel(state, 'a', { kind: 'tab', groupId }))).toEqual(['b', 'c', 'a']);
  });

  it('keeps every panel exactly once through tab, split, drawer and back', () => {
    let state = beside();
    state = movePanel(state, 'b', { kind: 'drawer', edge: 'right' });
    expect(openDrawer(state)).toBe('right');
    expect(rectsOf(state).panels.b?.place).toBe('drawer');
    state = movePanel(state, 'b', { kind: 'tab', groupId: state.root.id });
    expect(ids(state)).toEqual(['a', 'b', 'c']);
    expect(state.drawers.right).toMatchObject({ panels: [], open: false });
  });

  it('wraps the whole layout for an edge target', () => {
    let state = base();
    state = movePanel(state, 'b', { kind: 'split', groupId: state.root.id, side: 'bottom' });
    state = movePanel(state, 'c', { kind: 'edge', side: 'left' });
    expect(split(state).dir).toBe('row');
    expect(child(state, 0).panels).toEqual(['c']);
  });

  it('fills the root again when the last panel goes to a drawer', () => {
    const start = createLayout(['a']);
    const state = movePanel(start, 'a', { kind: 'drawer', edge: 'left' });
    expect(state.root).toMatchObject({ type: 'group', panels: [] });
    expect(state.drawers.left.panels).toEqual(['a']);
  });

  it('gives back an all-collapsed split its last pane', () => {
    let state = beside();
    state = movePanel(state, 'c', { kind: 'split', groupId: child(state, 1).id, side: 'right' });
    // A layout kept with every pane folded, which no fold makes.
    state = structuredClone(state);
    child(state, 0).collapsed = true;
    child(state, 1).collapsed = true;
    state = removePanel(state, 'c');
    expect(child(state, 1).collapsed).toBe(false);
  });

  it('keeps a lasting group with no tabs left, for a document to open in', () => {
    let state = beside();
    state = structuredClone(state);
    child(state, 1).lasting = true;
    state = movePanel(state, 'b', { kind: 'tab', groupId: child(state, 0).id });
    expect(child(state, 1)).toMatchObject({ panels: [], active: null, lasting: true });
    expect(checkLayout(state)).toEqual(state);
  });

  it('refuses what is not there', () => {
    expect(() => movePanel(base(), 'nope', { kind: 'edge', side: 'left' })).toThrow('No panel');
    expect(() => addPanel(base(), 'd', { kind: 'tab', groupId: 'nope' })).toThrow('No group');
    const state = beside();
    expect(() => addPanel(state, 'd', { kind: 'tab', groupId: split(state).id })).toThrow(
      'No group',
    );
    expect(() => must(undefined)).toThrow('No value');
  });
});

describe('addBeside()', () => {
  it('lands a new panel as the tab after the current one', () => {
    const state = addBeside(base(), 'd', 'a');
    expect(state.root).toMatchObject({ panels: ['a', 'd', 'b', 'c'], active: 'd' });
  });

  it('lands in the drawer the current panel is in', () => {
    const start = movePanel(base(), 'c', { kind: 'drawer', edge: 'bottom' });
    const closed = setDrawer(start, 'bottom', false);
    const state = addBeside(closed, 'd', 'c');
    expect(state.drawers.bottom).toMatchObject({ panels: ['c', 'd'], active: 'd', open: true });
  });

  it('lands at the end of the first group with no current panel', () => {
    expect(addBeside(base(), 'd', undefined).root).toMatchObject({
      panels: ['a', 'b', 'c', 'd'],
    });
  });

  it('brings back the edge it lands behind', () => {
    let state = beside();
    state = collapse(state, child(state, 1).id);
    state = addBeside(state, 'd', 'b');
    expect(child(state, 1)).toMatchObject({ collapsed: false, active: 'd' });
  });
});

describe('addPanel()', () => {
  it('puts a new panel in a drawer, and slides out only that one', () => {
    let state = addPanel(base(), 'd', { kind: 'drawer', edge: 'left' });
    state = addPanel(state, 'e', { kind: 'drawer', edge: 'right' });
    expect(openDrawer(state)).toBe('right');
    expect(state.drawers.left.open).toBe(false);
  });

  it('joins a group as its active tab, and brings it back from a strip', () => {
    const start = collapse(beside(), 'g2');
    const state = addPanel(start, 'd', { kind: 'tab', groupId: child(start, 1).id });
    expect(child(state, 1)).toMatchObject({ panels: ['b', 'd'], active: 'd', collapsed: false });
  });
});

describe('removePanel()', () => {
  it('moves the active tab to its neighbour', () => {
    const state = removePanel(activate(base(), 'b'), 'b');
    expect(state.root).toMatchObject({ panels: ['a', 'c'], active: 'c' });
    expect(removePanel(activate(base(), 'c'), 'c').root).toMatchObject({ active: 'b' });
  });

  it('closes a drawer it empties', () => {
    const start = movePanel(base(), 'c', { kind: 'drawer', edge: 'right' });
    expect(removePanel(start, 'c').drawers.right).toMatchObject({ panels: [], open: false });
  });

  it('leaves an empty group behind the last panel, and ignores what is not there', () => {
    const state = createLayout(['a']);
    expect(removePanel(state, 'a').root).toMatchObject({ panels: [], active: null });
    expect(removePanel(state, 'nope')).toBe(state);
  });
});

describe('unfoldAround()', () => {
  it('brings back a node and every split round it, and leaves alone an id that is not there', () => {
    let state = beside();
    state = movePanel(state, 'c', { kind: 'split', groupId: child(state, 1).id, side: 'bottom' });
    state = collapse(state, inner(state).id);
    const opened = structuredClone(state);
    unfoldAround(opened, inner(state).id);
    expect(inner(opened).collapsed).toBe(false);
    unfoldAround(opened, 'nowhere');
  });
});

describe('activate()', () => {
  it('shows the tab, and opens the drawer it is in', () => {
    expect(activate(base(), 'c').root).toMatchObject({ active: 'c' });
    const closed = setDrawer(
      movePanel(base(), 'c', { kind: 'drawer', edge: 'left' }),
      'left',
      false,
    );
    expect(activate(closed, 'c').drawers.left.open).toBe(true);
  });

  it('brings back every edge around the panel', () => {
    let state = beside();
    state = movePanel(state, 'c', { kind: 'split', groupId: child(state, 1).id, side: 'bottom' });
    state = collapse(state, inner(state).id);
    state = activate(state, 'c');
    expect(inner(state).collapsed).toBe(false);
  });

  it('refuses a panel that is not there', () => {
    expect(() => activate(base(), 'nope')).toThrow('No panel');
  });
});

describe('setDrawer()', () => {
  it('slides one drawer out at a time, and an empty one never', () => {
    let state = movePanel(base(), 'b', { kind: 'drawer', edge: 'left' });
    state = movePanel(state, 'c', { kind: 'drawer', edge: 'bottom' });
    expect(openDrawer(setDrawer(state, 'left', true))).toBe('left');
    expect(openDrawer(setDrawer(state, 'bottom', false))).toBeUndefined();
    expect(setDrawer(base(), 'right', true).drawers.right.open).toBe(false);
  });
});

describe('collapse() and restore()', () => {
  it('leaves a strip, and restores the exact size', () => {
    let state = beside();
    state = resizeEdge(state, split(state).id, 0, 137, box);
    const left = child(state, 0).id;
    const right = child(state, 1).id;
    const before = rectsOf(state);
    const collapsed = collapse(state, right);
    const rects = rectsOf(collapsed);
    expect(rects.strips).toEqual([
      expect.objectContaining({ id: right, panels: ['b'], upright: true }),
    ]);
    expect(rects.strips[0]?.rect.w).toBe(metrics.row);
    expect(rects.panels.b).toMatchObject({ visible: false, place: 'collapsed' });
    expect(rects.nodes[left]?.w).toBe(box.w - metrics.row - metrics.gutter);
    expect(rects.gutters[0]?.enabled).toBe(false);
    expect(rectsOf(restore(collapsed, right)).nodes).toEqual(before.nodes);
  });

  it('says how far along its split each edge sits, and nothing of one with no room', () => {
    const rects = rectsOf(beside());
    const edge = must(rects.gutters[0]);
    expect(edge.share).toBe(Math.round((100 * (edge.rect.x - box.x)) / box.w));
    const none = computeRects(beside(), { ...box, w: 0 });
    expect(none.gutters[0]?.share).toBe(0);
  });

  it('lies flat in a column', () => {
    const start = base();
    let state = movePanel(start, 'b', { kind: 'split', groupId: start.root.id, side: 'bottom' });
    state = collapse(state, child(state, 1).id);
    expect(rectsOf(state).strips[0]).toMatchObject({
      upright: false,
      rect: { h: metrics.row, w: box.w },
    });
  });

  it('collapses a split as one, with all its panels on the strip', () => {
    let state = beside();
    state = movePanel(state, 'c', { kind: 'split', groupId: child(state, 1).id, side: 'bottom' });
    state = collapse(state, inner(state).id);
    expect(rectsOf(state).strips[0]?.panels).toEqual(['b', 'c']);
  });

  it('keeps the last thing open in the window: it cannot fold, and says why', () => {
    let state = beside();
    state = collapse(state, child(state, 0).id);
    expect(canCollapse(state, child(state, 1).id)).toBe(false);
    expect(foldOf(state, child(state, 1).id)).toBeUndefined();
    expect(collapse(state, child(state, 1).id)).toBe(state);
    expect(FOLD_REFUSED).toBe('Nothing else in the window is open to take its place');
  });

  it('folds the split with the last open part of it, as far out as that goes', () => {
    let state = beside();
    state = movePanel(state, 'c', { kind: 'split', groupId: child(state, 1).id, side: 'bottom' });
    const column = inner(state);
    const [top, bottom] = column.children.map(({ id }) => id);
    state = collapse(state, must(bottom));
    expect(foldOf(state, must(top))?.id).toBe(column.id);
    state = collapse(state, must(top));
    expect(inner(state).collapsed).toBe(true);
    expect(rectsOf(state).strips.map(({ id }) => id)).toEqual([column.id]);
    // The split's strip brings it back as the person left it inside.
    const back = restore(state, column.id);
    expect(rectsOf(back).strips.map(({ id }) => id)).toEqual([bottom]);
  });

  it('brings back a group that folded with its split, and the split round it', () => {
    let state = beside();
    state = movePanel(state, 'c', { kind: 'split', groupId: child(state, 1).id, side: 'bottom' });
    const [top, bottom] = inner(state).children.map(({ id }) => id);
    state = collapse(collapse(state, must(bottom)), must(top));
    expect(rectsOf(restore(state, must(top))).strips.map(({ id }) => id)).toEqual([bottom]);
  });

  it('never folds a lone group, which is the whole window', () => {
    expect(canCollapse(base(), 'g1')).toBe(false);
    expect(collapse(base(), 'g1')).toEqual(base());
  });

  it('cannot collapse what holds nothing or is not there', () => {
    expect(canCollapse(createLayout(), 'g1')).toBe(false);
    expect(canCollapse(base(), 'nope')).toBe(false);
    expect(canCollapse(beside(), split(beside()).id)).toBe(false);
    const state = base();
    expect(restore(state, 'nope')).toEqual(state);
  });
});

describe('flip()', () => {
  it('switches panes between rows and columns', () => {
    const state = beside();
    expect(split(flip(state, split(state).id)).dir).toBe('column');
    expect(split(flip(flip(state, split(state).id), split(state).id)).dir).toBe('row');
  });

  it('ignores anything but a split', () => {
    const state = base();
    expect(flip(state, 'g1')).toBe(state);
  });
});

describe('referenceNode()', () => {
  it('is what sits on the right of the main area', () => {
    const state = beside();
    expect(referenceNode(state)?.id).toBe(child(state, 1).id);
  });

  it('is nothing with one group, or panes stacked in rows', () => {
    expect(referenceNode(base())).toBeUndefined();
    const start = base();
    const rows = movePanel(start, 'b', { kind: 'split', groupId: start.root.id, side: 'top' });
    expect(referenceNode(rows)).toBeUndefined();
  });
});

describe('computeRects()', () => {
  it('tiles: nothing overlaps, and everything fills the box', () => {
    let state = beside();
    state = movePanel(state, 'c', { kind: 'split', groupId: child(state, 1).id, side: 'bottom' });
    const rects = rectsOf(state);
    const parts = [
      ...rects.groups.flatMap((g) => [g.strip, g.body]),
      ...rects.gutters.map((g) => g.rect),
    ];
    noOverlap(parts);
    expect(parts.reduce((sum, r) => sum + r.w * r.h, 0)).toBe(box.w * box.h);
  });

  it('puts a browser bar over the page of a panel that has one', () => {
    const state = activate(base(), 'b');
    const rects = rectsOf(state, new Set(['b']));
    const group = rects.groups[0];
    expect(group?.bar).toEqual({ ...group?.body, h: metrics.browserBar });
    expect(rects.panels.b?.rect.y).toBe((group?.body.y ?? 0) + metrics.browserBar);
    expect(rects.panels.a?.rect).toEqual(group?.body);
    expect(rectsOf(base(), new Set(['b'])).groups[0]?.bar).toBeUndefined();
  });

  it('shrinks tabs to fit, between their limits', () => {
    const many = Array.from({ length: 12 }, (_, i) => `p${i}`);
    const tabs = rectsOf(createLayout(many)).groups[0]?.tabs ?? [];
    expect(tabs[0]?.rect.w).toBeLessThan(metrics.maxTab);
    expect(tabs[0]?.rect.w).toBeGreaterThanOrEqual(metrics.minTab);
    expect(rectsOf(createLayout(['a'])).groups[0]?.tabs[0]?.rect.w).toBe(metrics.maxTab);
  });

  it('marks a group as a pane of its split', () => {
    const rects = rectsOf(beside());
    expect(rects.groups[0]?.stack?.dir).toBe('row');
    expect(rectsOf(base()).groups[0]?.stack).toBeUndefined();
  });

  it.each(['left', 'right', 'bottom'] as const)(
    'keeps a strip for a drawer on the %s, open or not',
    (edge) => {
      const start = movePanel(base(), 'c', { kind: 'drawer', edge });
      const open = rectsOf(start);
      const drawer = open.drawers[edge];
      expect(drawer).toMatchObject({ open: true, panels: ['c'], active: 'c' });
      expect(open.panels.c).toMatchObject({ visible: true, place: 'drawer', holder: edge });
      const across = edge === 'bottom' ? drawer?.rail.h : drawer?.rail.w;
      expect(across).toBe(metrics.row);
      noOverlap([must(drawer).rail, must(drawer).rect, must(drawer).resize]);
      const closed = rectsOf(setDrawer(start, edge, false));
      expect(closed.panels.c?.visible).toBe(false);
      expect(closed.area).toEqual(open.area);
    },
  );

  it('keeps a drawer between its limits, and leaves room for the page under it', () => {
    const start = movePanel(base(), 'c', { kind: 'drawer', edge: 'right' });
    expect(rectsOf(resizeDrawer(start, 'right', 1)).drawers.right?.rect.w).toBe(metrics.minDrawer);
    const wide = rectsOf(resizeDrawer(start, 'right', 9999));
    expect(wide.drawers.right?.rect.w).toBe(wide.area.w - metrics.least);
  });
});

describe('dropTargetAt()', () => {
  it('finds nothing outside the panels', () => {
    expect(at(base(), 'a', 10, 10)).toBeUndefined();
    expect(at(base(), 'a', box.x + 200, box.y - 5)).toBeUndefined();
  });

  it('splits on the sides of a body, and joins in the middle', () => {
    const state = base();
    const b = bodyOf(state);
    const hit = (fx: number, fy: number) => at(state, 'c', b.x + b.w * fx, b.y + b.h * fy)?.target;
    expect(hit(0.1, 0.5)).toMatchObject({ kind: 'split', side: 'left' });
    expect(hit(0.9, 0.5)).toMatchObject({ kind: 'split', side: 'right' });
    expect(hit(0.5, 0.1)).toMatchObject({ kind: 'split', side: 'top' });
    expect(hit(0.5, 0.9)).toMatchObject({ kind: 'split', side: 'bottom' });
    expect(hit(0.5, 0.5)).toEqual({ kind: 'tab', groupId: state.root.id });
  });

  it('shows half the body for a split', () => {
    const state = base();
    const b = bodyOf(state);
    expect(at(state, 'c', b.x + b.w * 0.9, b.y + 200)?.rect).toEqual({
      ...b,
      x: b.x + b.w - b.w / 2,
      w: b.w / 2,
    });
    expect(at(state, 'c', b.x + 300, b.y + b.h * 0.9)?.rect).toEqual({
      ...b,
      y: b.y + b.h - b.h / 2,
      h: b.h / 2,
    });
  });

  it('gives the place between tabs on a strip, with a marker there', () => {
    const state = base();
    const { strip, tabs } = rectsOf(state).groups[0] ?? { strip: box, tabs: [] };
    const y = strip.y + 10;
    const first = must(tabs[0]).rect;
    expect(at(state, 'c', first.x + 10, y)?.target).toMatchObject({ kind: 'tab', index: 0 });
    const hit = at(state, 'c', first.x + first.w - 10, y);
    expect(hit?.target).toMatchObject({ kind: 'tab', index: 1 });
    expect(hit?.marker?.x).toBe(first.x + first.w - metrics.markerWidth / 2);
    const end = at(state, 'c', strip.x + strip.w - 100, y);
    expect(end?.target).toMatchObject({ kind: 'tab', index: 3 });
  });

  it('marks the start of an empty strip', () => {
    const state = createLayout();
    const { strip } = rectsOf(state).groups[0] ?? { strip: box };
    expect(at(state, 'x', strip.x + 300, strip.y + 5)?.marker?.x).toBe(
      strip.x - metrics.markerWidth / 2,
    );
  });

  it('draws the marker by the text size', () => {
    const rem = 24;
    const state = base();
    const rects = computeRects(state, box, { rem });
    const { strip } = must(rects.groups[0]);
    const { markerWidth, markerInset } = pixels(rem);
    expect(dropTargetAt(state, rects, 'x', strip.x, strip.y + 5)?.marker).toEqual({
      x: strip.x - markerWidth / 2,
      y: strip.y + markerInset,
      w: markerWidth,
      h: strip.h - 2 * markerInset,
    });
  });

  it('finds nothing on the body of the panel alone in its group', () => {
    const state = createLayout(['a']);
    const b = bodyOf(state);
    expect(at(state, 'a', b.x + 300, b.y + 300)).toBeUndefined();
    expect(at(state, 'b', b.x + 300, b.y + 300)).toBeDefined();
  });

  it('goes to a drawer at the edges', () => {
    const state = base();
    const { x, y, w, h } = box;
    expect(at(state, 'a', x + 3, y + 200)?.target).toEqual({ kind: 'drawer', edge: 'left' });
    expect(at(state, 'a', x + w - 3, y + 200)?.target).toEqual({ kind: 'drawer', edge: 'right' });
    expect(at(state, 'a', x + 300, y + h - 3)?.target).toEqual({ kind: 'drawer', edge: 'bottom' });
    expect(at(state, 'a', x + w - 3, y + 200)?.rect.w).toBe(metrics.defaultDrawer);
    expect(at(state, 'a', x + 3, y + 200)?.rect).toMatchObject({ x, w: metrics.defaultDrawer });
    expect(at(state, 'a', x + 300, y + h - 3)?.rect.h).toBe(metrics.defaultDrawer);
  });

  it('joins an open drawer anywhere over it, and a closed one on its strip', () => {
    const open = movePanel(base(), 'c', { kind: 'drawer', edge: 'right' });
    const { rect, rail } = rectsOf(open).drawers.right ?? { rect: box, rail: box };
    expect(at(open, 'a', rect.x + 100, rect.y + 100)?.target).toEqual({
      kind: 'drawer',
      edge: 'right',
    });
    const closed = setDrawer(open, 'right', false);
    expect(at(closed, 'a', rail.x + 10, rail.y + 100)?.rect).toEqual(rect);
    expect(at(closed, 'a', rect.x + 100, rect.y + 300)?.target.kind).not.toBe('drawer');
  });

  it('joins a collapsed group on its strip, but not a collapsed split', () => {
    const state = collapse(beside(), 'g2');
    const strip = must(rectsOf(state).strips[0]).rect;
    expect(at(state, 'a', strip.x + 30, strip.y + 100)?.target).toEqual({
      kind: 'tab',
      groupId: 'g2',
    });
    const box2 = movePanel(beside(), 'c', { kind: 'split', groupId: 'g2', side: 'bottom' });
    const column = collapse(box2, inner(box2).id);
    const flat = must(rectsOf(column).strips[0]).rect;
    expect(at(column, 'a', flat.x + 30, flat.y + 100)).toBeUndefined();
  });

  it('finds nothing on a gutter', () => {
    const state = beside();
    const gutter = must(rectsOf(state).gutters[0]).rect;
    expect(at(state, 'a', gutter.x + 2, gutter.y + 100)).toBeUndefined();
  });
});

/** Three parts of a row, each a width of its own, and their ids. */
function unevenRow() {
  const row = movePanel(beside(), 'c', { kind: 'edge', side: 'right' });
  const { id } = split(row);
  const state = resizeEdge(resizeEdge(row, id, 0, -90, box), id, 1, 40, box);
  return { state, id, parts: [0, 1, 2].map((index) => child(state, index).id) };
}

describe('evenEdge()', () => {
  it('gives the two parts beside an edge the same room, and leaves every other its own', () => {
    const { state, id, parts } = unevenRow();
    const widths = (of: Layout) => parts.map((part) => nodes(of)[part]!.w);
    const [first, second, last] = widths(state);
    expect(first).not.toBe(second);
    const even = widths(evenEdge(state, id, 0, box));
    expect(even[0]).toBeCloseTo((first! + second!) / 2);
    expect(even[1]).toBeCloseTo((first! + second!) / 2);
    expect(even[2]).toBeCloseTo(last!);
  });

  it('goes past a folded part, and changes nothing where a side has no open part', () => {
    const { state, id, parts } = unevenRow();
    const folded = collapse(state, parts[1]!);
    const shown = nodes(evenEdge(folded, id, 0, box));
    expect(shown[parts[0]!]!.w).toBeCloseTo(shown[parts[2]!]!.w);
    const alone = collapse(beside(), child(beside(), 1).id);
    expect(evenEdge(alone, split(alone).id, 0, box)).toBe(alone);
    expect(evenEdge(state, 'nope', 0, box)).toBe(state);
  });
});

describe('resizeEdge()', () => {
  it('moves one edge from the drag start, and stops at the minimum', () => {
    const state = beside();
    const [left, right] = [child(state, 0).id, child(state, 1).id];
    const before = nodes(state);
    const moved = nodes(resizeEdge(state, split(state).id, 0, 100, box));
    expect(moved[left]?.w).toBe((before[left]?.w ?? 0) + 100);
    expect(moved[right]?.w).toBe((before[right]?.w ?? 0) - 100);
    expect(nodes(resizeEdge(state, split(state).id, 0, 5000, box))[right]?.w).toBe(metrics.least);
    expect(nodes(resizeEdge(state, split(state).id, 0, -5000, box))[left]?.w).toBe(metrics.least);
  });

  it('gives room between the open parts on either side of a folded one, from each of its edges', () => {
    const three = movePanel(beside(), 'c', { kind: 'edge', side: 'right' });
    const [one, middle, last] = [0, 1, 2].map((index) => child(three, index).id);
    const state = collapse(three, middle!);
    expect(rectsOf(state).gutters.map(({ enabled }) => enabled)).toEqual([true, true]);
    const before = nodes(state);
    for (const edge of [0, 1]) {
      const moved = nodes(resizeEdge(state, split(state).id, edge, 60, box));
      expect(moved[one!]!.w).toBe(before[one!]!.w + 60);
      expect(moved[middle!]!.w).toBe(metrics.row);
      expect(moved[last!]!.w).toBe(before[last!]!.w - 60);
    }
  });

  it('works down a column', () => {
    const start = base();
    const state = movePanel(start, 'b', { kind: 'split', groupId: start.root.id, side: 'bottom' });
    const [top] = [child(state, 0).id];
    const before = rectsOf(state).nodes[top]?.h ?? 0;
    expect(rectsOf(resizeEdge(state, split(state).id, 0, 50, box)).nodes[top]?.h).toBe(before + 50);
  });

  it('leaves alone an edge beside a strip, one that is not there, and a pane too small', () => {
    const state = beside();
    const collapsed = collapse(state, child(state, 1).id);
    expect(resizeEdge(collapsed, split(state).id, 0, 50, box)).toBe(collapsed);
    expect(resizeEdge(state, 'nope', 0, 50, box)).toBe(state);
    expect(resizeEdge(state, split(state).id, 5, 50, box)).toBe(state);
    const tiny = { ...box, w: 200 };
    expect(resizeEdge(state, split(state).id, 0, 50, tiny)).toBe(state);
  });
});

describe('locate()', () => {
  it('says where a panel is, in the tree or a drawer', () => {
    expect(locate(base(), 'a')?.kind).toBe('group');
    const state = movePanel(base(), 'a', { kind: 'drawer', edge: 'left' });
    expect(locate(state, 'a')).toMatchObject({ kind: 'drawer', edge: 'left' });
    expect(locate(state, 'nope')).toBeUndefined();
  });
});

describe('the whole model', () => {
  it('survives JSON, for the layout after quitting', () => {
    let state = beside();
    state = movePanel(state, 'c', { kind: 'drawer', edge: 'bottom' });
    state = collapse(state, child(state, 1).id);
    const back: Layout = JSON.parse(JSON.stringify(state));
    expect(rectsOf(back)).toEqual(rectsOf(state));
  });

  it('keeps every panel once and the layout tiled through random moves', () => {
    let seed = 42;
    const random = (n: number) => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed % n;
    };
    const pick = <T>(list: readonly T[]) => must(list[random(list.length)]);
    const panels = ['a', 'b', 'c', 'd', 'e'];
    const sides = ['left', 'right', 'top', 'bottom'] as const;
    const big = { x: 0, y: 0, w: 4000, h: 3000 };
    let state = createLayout(panels);
    for (let i = 0; i < 2000; i++) {
      const before = computeRects(state, big);
      const groups = [...before.groups.map(({ id }) => id), ...before.strips.map(({ id }) => id)];
      const panel = pick(panels);
      const group = pick(groups);
      const hasGroup = before.groups.some(({ id }) => id === group);
      const move = random(7);
      if (move < 2 && hasGroup) {
        state = movePanel(state, panel, { kind: 'split', groupId: group, side: pick(sides) });
      } else if (move === 2 && hasGroup) {
        state = movePanel(state, panel, { kind: 'tab', groupId: group });
      } else if (move === 3) {
        state = movePanel(state, panel, {
          kind: 'drawer',
          edge: pick(['left', 'right', 'bottom'] as const),
        });
      } else if (move === 4) {
        state = movePanel(state, panel, { kind: 'edge', side: pick(sides) });
      } else if (move === 5) {
        state = collapse(state, group);
      } else {
        state = restore(state, group);
      }
      expect(ids(state)).toEqual(panels);
      const rects = computeRects(state, big);
      expect(Object.keys(rects.panels)).toHaveLength(panels.length);
      noOverlap(
        [
          ...rects.groups.flatMap((g) => [g.strip, g.body]),
          ...rects.gutters.map((g) => g.rect),
          ...rects.strips.map((s) => s.rect),
        ].filter(({ w, h }) => w > 0 && h > 0),
      );
    }
  });
});

const group = (id: string, panels: string[]): LayoutNode => ({
  type: 'group',
  id,
  panels,
  active: panels[0] ?? null,
  collapsed: false,
});
const row = (children: LayoutNode[], sizes: number[]): LayoutNode => ({
  type: 'split',
  id: 's9',
  dir: 'row',
  children,
  sizes,
  collapsed: false,
});
const holding = (root: LayoutNode): Layout => ({ ...createLayout([]), root });

const pair = () => holding(row([group('g8', ['a', 'c']), group('g9', ['b'])], []));

describe('a saved layout short of sizes', () => {
  it('shares the space evenly', () => {
    const [left, right] = computeRects(pair(), box).groups;
    expect(Math.abs(must(left).strip.w - must(right).strip.w)).toBeLessThanOrEqual(1);
  });

  it('still takes a new split and a resize', () => {
    const moved = movePanel(pair(), 'c', { kind: 'split', groupId: 'g8', side: 'right' });
    expect(split(moved).sizes).toHaveLength(3);
    expect(split(resizeEdge(pair(), 's9', 0, 40, box)).sizes).toHaveLength(2);
  });

  it('flattens a split of the same direction', () => {
    const nested = row([group('g6', ['a']), group('g7', ['b'])], [1]);
    const state = holding(row([group('g4', ['c']), group('g5', ['d']), nested], [1, 1, 1]));
    expect(split(removePanel(state, 'd')).sizes).toHaveLength(3);
  });

  it('comes down to one empty group when its last panel goes', () => {
    const state = holding(row([group('g8', ['a']), group('g9', [])], [1, 1]));
    const emptied = removePanel(state, 'a');
    expect(emptied.root.type).toBe('group');
    expect(allPanels(emptied)).toEqual([]);
  });
});
