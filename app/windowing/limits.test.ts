// @vitest-environment node
import { describe, expect, it } from 'vite-plus/test';
import { addPanel, createLayout, must } from './layout.ts';
import { collapse } from './layout-fold.ts';
import type { Group, Layout, Rect, Split } from './layout.ts';
import { computeRects } from './layout-rects.ts';
import type { Fit } from './layout-rects.ts';
import { pixels } from './sizes.ts';
import { resizeEdge } from './layout-drag.ts';
import { checkLayout, eachOnce } from './layout-check.ts';
import { WINDOW_ID } from './layout-popped.ts';
import { group as tabGroup, split } from '../../test/split-app.ts';

const box: Rect = { x: 0, y: 0, w: 1600, h: 800 };

/** Three panes in a row, as GrimSpec's window has them: a side, the middle, and a side. */
function three(): Layout {
  let state = createLayout(['middle']);
  state = addPanel(state, 'left', { kind: 'edge', side: 'left' });
  state = addPanel(state, 'right', { kind: 'edge', side: 'right' });
  root(state).sizes = [1, 1, 1];
  return state;
}
function root(state: Layout): Split {
  if (state.root.type !== 'split') {
    throw new Error('Not a split');
  }
  return state.root;
}
const idOf = (state: Layout, index: number) => must(root(state).children[index]).id;
function widths(state: Layout, fit: Fit = {}) {
  const { nodes } = computeRects(state, box, fit);
  return root(state).children.map(({ id }) => must(nodes[id]).w);
}
const strip = pixels().row;
const least = pixels().least;

describe('the sizes of the panes in a row', () => {
  it('share the window by their weights, with no most on any pane', () => {
    const state = three();
    // Shared alike, each takes 529 pixels of 1588, and the one left over goes to the first.
    expect(widths(state)).toEqual([530, 529, 529]);
    root(state).sizes = [4, 1, 1];
    // 1058.67 and 264.67 twice: the two parts left over go to the first two.
    expect(widths(state)).toEqual([1059, 265, 264]);
  });

  it('give a collapsed pane its strip, and the rest to the others', () => {
    const start = three();
    const state = collapse(start, idOf(start, 2));
    expect(widths(state)).toEqual([776, 776, strip]);
  });

  it('let the side panes share the window with the middle folded', () => {
    const state = collapse(three(), 'g1');
    expect(widths(state)).toEqual([776, strip, 776]);
  });

  it('grow, as an edge is dragged, until the pane beside reaches its least', () => {
    const state = three();
    const edge = (delta: number, at = 0) =>
      widths(resizeEdge(state, root(state).id, at, delta, box));
    expect(edge(50)).toEqual([580, 479, 529]);
    expect(edge(5000)).toEqual([530 + 529 - least, least, 529]);
    expect(edge(-5000)[0]).toBe(least);
  });

  it("follow the page's rem: at 20 pixels a rem, the least is 200 pixels", () => {
    const state = three();
    const moved = resizeEdge(state, root(state).id, 0, -5000, box, { rem: 20 });
    expect(widths(moved, { rem: 20 })[0]).toBe(200);
  });

  it('weighs a pane with no weight kept as one', () => {
    const state = three();
    root(state).sizes = [];
    const moved = resizeEdge(state, root(state).id, 0, 50, box);
    expect(widths(moved)).toEqual([580, 479, 529]);
  });

  it('leaves a collapsed pane its weight as the edges beside it move', () => {
    const start = three();
    const state = collapse(start, idOf(start, 2));
    const moved = resizeEdge(state, root(state).id, 0, 50, box);
    expect(root(moved).sizes[2]).toBe(1);
    expect(widths(moved)[0]).toBe(widths(state)[0]! + 50);
  });

  it('still refuses an edge between panes with no room to move', () => {
    const state = three();
    const tiny = { ...box, w: 300 };
    expect(resizeEdge(state, root(state).id, 0, 10, tiny, { room: { fold: false } })).toBe(state);
  });
});

/** The middle over a bottom pane, in a column. */
function stacked(): Layout {
  const state = createLayout(['middle']);
  return addPanel(state, 'bottom', { kind: 'edge', side: 'bottom' });
}
function heights(state: Layout, fit: Fit = {}) {
  const { nodes } = computeRects(state, box, fit);
  return root(state).children.map(({ id }) => must(nodes[id]).h);
}
/** The middle needs 20rem of rows under its tab bar. */
const rows = (group: Group) => (group.panels.includes('middle') ? 20 : 0);

describe('the least height of a group', () => {
  it('is the base least, or the tab row and the rows under it where they need more', () => {
    const state = stacked();
    const dragged = resizeEdge(state, root(state).id, 0, -5000, box, { rows });
    // 2.25rem of tab row and 20rem of rows, at 16 pixels a rem.
    expect(heights(dragged, { rows })[0]).toBe(356);
    const other = resizeEdge(state, root(state).id, 0, 5000, box, { rows });
    expect(heights(other, { rows })[1]).toBe(least);
  });
});

describe('the kept layout check', () => {
  it('takes back a layout of the right shape that holds each panel once', () => {
    const state = three();
    expect(checkLayout(structuredClone(state))).toEqual(state);
    expect(eachOnce(state)).toBe(true);
  });

  it('refuses anything else', () => {
    const state = three();
    const twice = structuredClone(state);
    twice.drawers.left.panels.push('middle');
    expect(checkLayout(twice)).toBeUndefined();
    expect(checkLayout({ ...state, nextId: 'two' })).toBeUndefined();
    expect(checkLayout(undefined)).toBeUndefined();
  });

  it('refuses a layout in which two parts have one id', () => {
    const state = createLayout(['a']);
    const twin = (id: string): Layout => ({
      ...state,
      nextId: 10,
      root: split('s1', 'row', [tabGroup('g1', ['a']), tabGroup(id, ['b'])]),
    });
    expect(checkLayout(twin('g2'))).toEqual(twin('g2'));
    expect(checkLayout(twin('g1'))).toBeUndefined();
    expect(checkLayout(twin('s1'))).toBeUndefined();
  });

  it('refuses a layout whose next id would come to one in use', () => {
    const tree = split('s2', 'row', [tabGroup('g1', ['a']), tabGroup('page', ['b'])]);
    const at = (nextId: number): Layout => ({ ...createLayout(), nextId, root: tree });
    expect(checkLayout(at(3))).toEqual(at(3));
    expect(checkLayout(at(2))).toBeUndefined();
    expect(checkLayout(at(1))).toBeUndefined();
    // A window of its own can take an id from the same count.
    const popped = [{ panel: 'c', from: 'g1', window: `${WINDOW_ID}5` }];
    expect(checkLayout({ ...at(5), popped })).toBeUndefined();
    expect(checkLayout({ ...at(6), popped })).toEqual({ ...at(6), popped });
  });
});
