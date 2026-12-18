/** A made-up app's window of free splits, for the windowing's tests. */
import { createLayout } from '../../app/windowing/layout.ts';
import type { Group, Layout, LayoutNode } from '../../app/windowing/layout.ts';

export const group = (id: string, panels: string[], collapsed = false): Group => ({
  type: 'group',
  id,
  panels,
  active: panels[0] ?? null,
  collapsed,
});

export const split = (
  id: string,
  dir: 'row' | 'column',
  children: LayoutNode[],
  sizes = children.map(() => 1),
): LayoutNode => ({ type: 'split', id, dir, children, sizes, collapsed: false });

/** A page in the middle, a tree on its left, and two tabs on its right. */
export const first = (): Layout => ({
  ...createLayout(),
  nextId: 10,
  root: split(
    'row',
    'row',
    [group('left', ['tree']), group('page', ['page']), group('right', ['a', 'b'])],
    [16, 46, 18],
  ),
});

/** The first layout with `b` in a group of its own under the page. */
export const withBottom = (): Layout => ({
  ...first(),
  root: split(
    'row',
    'row',
    [
      group('left', ['tree']),
      split('middle', 'column', [group('page', ['page']), group('under', ['b'])], [3, 1]),
      group('right', ['a']),
    ],
    [16, 46, 18],
  ),
});
