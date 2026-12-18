/** The window's commands on the layout: a whole group moved, maximized, evened, and found. */
import { describe, expect, it } from 'vite-plus/test';
import { allPanels, find, groupsOf, removePanel } from '../../app/windowing/layout.ts';
import type { Layout, LayoutNode, Split } from '../../app/windowing/layout.ts';
import { computeRects } from '../../app/windowing/layout-rects.ts';
import {
  evenGroups,
  evenSizes,
  groupBeside,
  groupNumbered,
  isMaximized,
  joinsAway,
  moveGroup,
  toggleMaximize,
} from '../../app/windowing/layout-commands.ts';
import { checkLayout } from '../../app/windowing/layout-check.ts';
import { first, withBottom } from './split-app.ts';

const box = { x: 0, y: 0, w: 1200, h: 800 };
const order = (layout: Layout) => groupsOf(layout.root).map(({ id }) => id);
function splitOf(layout: Layout, id: string): Split {
  const node = find(layout, id)?.node;
  if (node?.type !== 'split') {
    throw new Error(`No split ${id}`);
  }
  return node;
}

describe('moveGroup()', () => {
  it('moves a whole group to the side of another, as it is', () => {
    const moved = moveGroup(first(), 'left', { kind: 'split', groupId: 'right', side: 'right' });
    expect(order(moved)).toEqual(['page', 'right', 'left']);
    expect(find(moved, 'left')?.node).toMatchObject({ panels: ['tree'], active: 'tree' });
  });

  it('joins its tabs to another group at the place the drop names, its own tab showing', () => {
    const start = first();
    const joined = moveGroup(start, 'right', { kind: 'tab', groupId: 'left', index: 0 });
    expect(find(joined, 'left')?.node).toMatchObject({
      panels: ['a', 'b', 'tree'],
      active: 'a',
      collapsed: false,
    });
    expect(order(joined)).toEqual(['left', 'page']);
    const atEnd = moveGroup(start, 'right', { kind: 'tab', groupId: 'left' });
    expect(find(atEnd, 'left')?.node).toMatchObject({ panels: ['tree', 'a', 'b'] });
  });

  it("stands along the window's edge, and leaves an emptied split to its last child", () => {
    const moved = moveGroup(withBottom(), 'under', { kind: 'edge', side: 'bottom' });
    expect(moved.root).toMatchObject({ type: 'split', dir: 'column' });
    expect(find(moved, 'middle')).toBeUndefined();
    expect(allPanels(moved).toSorted()).toEqual(allPanels(withBottom()).toSorted());
  });

  it('changes nothing on itself, into a drawer, or for the lone group of a window', () => {
    const start = first();
    expect(moveGroup(start, 'left', { kind: 'tab', groupId: 'left' })).toBe(start);
    expect(moveGroup(start, 'left', { kind: 'drawer', edge: 'left' })).toBe(start);
    const lone = { ...start, root: find(start, 'page')!.node };
    expect(moveGroup(lone, 'page', { kind: 'edge', side: 'left' })).toBe(lone);
    expect(moveGroup(start, 'row', { kind: 'edge', side: 'left' })).toBe(start);
  });

  it('never joins a lasting group to other tabs, as it would go, but moves it beside them', () => {
    const start = structuredClone(first());
    const page = find(start, 'page')!.node;
    if (page.type === 'group') {
      page.lasting = true;
    }
    expect(joinsAway(start, 'page', { kind: 'tab', groupId: 'left' })).toBe(true);
    expect(moveGroup(start, 'page', { kind: 'tab', groupId: 'left' })).toBe(start);
    expect(joinsAway(start, 'page', { kind: 'split', groupId: 'left', side: 'left' })).toBe(false);
    expect(joinsAway(start, 'left', { kind: 'tab', groupId: 'right' })).toBe(false);
  });

  it('refuses a group that is not there, which is a mistake', () => {
    expect(() => moveGroup(first(), 'nowhere', { kind: 'edge', side: 'left' })).toThrow(
      'No group nowhere',
    );
    expect(() => moveGroup(first(), 'left', { kind: 'tab', groupId: 'nowhere' })).toThrow(
      'No group nowhere',
    );
    expect(() => moveGroup(withBottom(), 'left', { kind: 'tab', groupId: 'middle' })).toThrow(
      'No group middle',
    );
  });
});

describe('toggleMaximize()', () => {
  it('folds every part beside the group, and puts back only what it folded', () => {
    const start = structuredClone(withBottom());
    find(start, 'right')!.node.collapsed = true;
    const big = toggleMaximize(start, 'page');
    expect(isMaximized(big, 'page')).toBe(true);
    expect(big.maximized).toEqual({ group: 'page', folded: ['under', 'left'] });
    expect(computeRects(big, box).groups.map(({ id }) => id)).toEqual(['page']);
    const back = toggleMaximize(big, 'page');
    expect(isMaximized(back, 'page')).toBe(false);
    expect(back).toEqual(start);
    expect(checkLayout(big)).toEqual(big);
  });

  it('gives the window to another group after putting back the last', () => {
    const big = toggleMaximize(withBottom(), 'page');
    const other = toggleMaximize(big, 'left');
    expect(other.maximized).toEqual({ group: 'left', folded: ['middle', 'right'] });
    expect(find(other, 'under')?.node.collapsed).toBe(false);
  });

  it('leaves alone a part gone since, and a node that is no group', () => {
    const big = toggleMaximize(withBottom(), 'page');
    const gone = structuredClone(big);
    gone.maximized!.folded.push('nowhere');
    expect(toggleMaximize(gone, 'page').maximized).toBeUndefined();
    expect(toggleMaximize(withBottom(), 'middle')).toEqual(withBottom());
  });
});

describe('a maximized group that goes', () => {
  it('puts back what it folded, so Toggle Maximize gives the window to the group asked', () => {
    const big = toggleMaximize(withBottom(), 'under');
    expect(big.maximized).toEqual({ group: 'under', folded: ['page', 'left', 'right'] });
    const closed = removePanel(big, 'b');
    expect(closed.maximized).toBeUndefined();
    expect(groupsOf(closed.root).map(({ id, collapsed }) => [id, collapsed])).toEqual([
      ['left', false],
      ['page', false],
      ['right', false],
    ]);
    expect(toggleMaximize(closed, 'page').maximized?.group).toBe('page');
  });
});

describe('evenSizes()', () => {
  it('shares a split evenly, and leaves anything but a split alone', () => {
    expect(splitOf(evenSizes(first(), 'row'), 'row').sizes).toEqual([1, 1, 1]);
    const start = first();
    expect(evenSizes(start, 'page')).toBe(start);
  });
});

/** Names the parts with these ids. */
const named = (ids: string[]) => (node: LayoutNode) => ids.includes(node.id);

describe('evenGroups()', () => {
  it('shares the room the parts it names hold evenly among them, in every split', () => {
    const start = withBottom();
    const even = evenGroups(start, named(['page', 'under', 'middle', 'right']));
    // The left keeps its 16, and the middle and right share their 64.
    expect([splitOf(even, 'row').sizes, splitOf(even, 'middle').sizes]).toEqual([
      [16, 32, 32],
      [2, 2],
    ]);
    expect(splitOf(start, 'middle').sizes).toEqual([3, 1]);
    // A folded part keeps the size it comes back at.
    const folded = structuredClone(start);
    find(folded, 'right')!.node.collapsed = true;
    expect(splitOf(evenGroups(folded, named(['middle', 'right'])), 'row').sizes).toEqual([
      16, 46, 18,
    ]);
    const lone = { ...first(), root: find(first(), 'page')!.node };
    expect(evenGroups(lone, () => true)).toEqual(lone);
  });
});

describe('groupNumbered() and groupBeside()', () => {
  it("count the groups in the layout's order, from 1", () => {
    expect(groupNumbered(withBottom(), 1)?.id).toBe('left');
    expect(groupNumbered(withBottom(), 3)?.id).toBe('under');
    expect(groupNumbered(withBottom(), 9)).toBeUndefined();
  });

  it('find the group drawn nearest on each side', () => {
    const rects = computeRects(withBottom(), box);
    expect(groupBeside(rects, 'page', 'left')).toBe('left');
    expect(groupBeside(rects, 'page', 'right')).toBe('right');
    expect(groupBeside(rects, 'page', 'bottom')).toBe('under');
    expect(groupBeside(rects, 'under', 'top')).toBe('page');
    expect(groupBeside(rects, 'page', 'top')).toBeUndefined();
    expect(groupBeside(rects, 'nowhere', 'top')).toBeUndefined();
  });

  it('take the group nearest along the side, then nearest across it', () => {
    const rects = computeRects(withBottom(), box);
    // From the right, the page and the group under it both lie left, at one distance: the first in the layout's order goes.
    expect(groupBeside(rects, 'right', 'left')).toBe('page');
  });
});
