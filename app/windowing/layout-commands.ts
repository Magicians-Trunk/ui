/**
 * What the window's commands do to the layout, besides a move of one tab (`layout.ts`): a move of
 * a whole editor group by the empty part of its tab bar, a group given the whole window and back,
 * a split's room or the whole window's shared evenly, a split turned between rows and columns,
 * the Trunk's reference panel, and the group the focus goes to by number or by side. Each is a pure function of the layout, or of the rects drawn from it.
 */
import { find, groupsOf, must, splitAround } from './layout.ts';
import { totalWeight, weightOf } from './layout-lengths.ts';
import { normalize, unmaximize } from './layout-normalize.ts';
import { giveRoom, keepShare, openNode } from './layout-rooms.ts';
import type { Grows } from './layout-rooms.ts';
import type { DropTarget, Group, Layout, LayoutNode, Side } from './layout.ts';
import type { Rects } from './layout-rects.ts';

/**
 * Whether a drop of a whole group onto other tabs would take away a lasting group, such as the
 * editor area's, which stays even with no tabs. Such a drop changes nothing.
 */
export function joinsAway(state: Layout, groupId: string, target: DropTarget): boolean {
  const node = find(state, groupId)?.node;
  return target.kind === 'tab' && node?.type === 'group' && node.lasting === true;
}

/**
 * Moves a whole group to `target`, as a tab would go there. On a group's tabs, its tabs join that
 * group's, at the place the drop names, with its own tab showing. On a side of a group, or along
 * the window's edge, the group stands there as it is. A drop on itself changes nothing, nor does a
 * lasting group's onto other tabs, as it would go.
 */
export function moveGroup(
  state: Layout,
  groupId: string,
  target: DropTarget,
  grows?: Grows,
): Layout {
  if (target.kind === 'drawer' || joinsAway(state, groupId, target)) {
    return state;
  }
  if ('groupId' in target && target.groupId === groupId) {
    return state;
  }
  const next = structuredClone(state);
  const { node, parent, index } = must(find(next, groupId), `group ${groupId}`);
  if (node.type !== 'group' || !parent) {
    return state;
  }
  const size = weightOf(parent, index);
  const share = size / totalWeight(parent);
  parent.children.splice(index, 1);
  parent.sizes.splice(index, 1);
  if (grows) {
    keepShare(next, groupId, share);
    giveRoom(parent, size, grows);
  }
  if (target.kind === 'edge') {
    splitAround(next, { node: next.root, parent: undefined, index: -1 }, target.side, node);
    return normalize(next);
  }
  const at = must(find(next, target.groupId), `group ${target.groupId}`);
  if (target.kind === 'split') {
    splitAround(next, at, target.side, node);
    return normalize(next);
  }
  if (at.node.type !== 'group') {
    throw new Error(`No group ${target.groupId}`);
  }
  at.node.panels.splice(target.index ?? at.node.panels.length, 0, ...node.panels);
  at.node.active = node.active;
  openNode(at.node, at.parent);
  return normalize(next);
}

/** Whether a group has the whole window now. */
export const isMaximized = (state: Layout, groupId: string) => state.maximized?.group === groupId;

/**
 * Gives a group the whole window: every part of the tree beside its path folds to its strip. A
 * second time, or for another group, puts back first what the last one folded.
 */
export function toggleMaximize(state: Layout, groupId: string): Layout {
  const next = structuredClone(state);
  const was = next.maximized?.group;
  unmaximize(next);
  if (was === groupId) {
    return next;
  }
  const folded: string[] = [];
  let found = find(next, groupId);
  if (found?.node.type !== 'group') {
    return next;
  }
  while (found?.parent) {
    const { node, parent } = found;
    for (const child of parent.children) {
      if (child === node || child.collapsed) {
        continue;
      }
      child.collapsed = true;
      folded.push(child.id);
    }
    found = find(next, parent.id);
  }
  next.maximized = { group: groupId, folded };
  return next;
}

/**
 * Shares the room that the open parts `among` names hold evenly among them, in every split of the
 * window, as Even Group Widths does. Every other part, and a folded one, keeps its size.
 */
export function evenGroups(state: Layout, among: (node: LayoutNode) => boolean): Layout {
  const next = structuredClone(state);
  const even = (node: LayoutNode) => {
    if (node.type !== 'split') {
      return;
    }
    const sharing = node.children.flatMap((child, i) =>
      !child.collapsed && among(child) ? [i] : [],
    );
    const room = sharing.reduce((sum, i) => sum + must(node.sizes[i], 'size'), 0);
    for (const i of sharing) {
      node.sizes[i] = room / sharing.length;
    }
    node.children.forEach(even);
  };
  even(next.root);
  return next;
}

/** The group shown at a place in the layout's order, from 1, as Focus Group 1 to 9 count them. */
export const groupNumbered = (state: Layout, number: number): Group | undefined =>
  groupsOf(state.root)[number - 1];

/** How far apart two spans are, along a line: 0 where they overlap. */
const gap = (a0: number, a1: number, b0: number, b1: number) =>
  Math.max(0, Math.max(a0, b0) - Math.min(a1, b1));

/**
 * The group drawn nearest on a side of another, as Focus Group Left, Right, Above and Below find
 * it: wholly past that side, and nearest across it, then nearest along it.
 */
export function groupBeside(rects: Rects, groupId: string, side: Side): string | undefined {
  const from = rects.groups.find(({ id }) => id === groupId);
  if (!from) {
    return undefined;
  }
  const a = { x0: from.strip.x, y0: from.strip.y, x1: from.body.x + from.body.w };
  const aBottom = from.body.y + from.body.h;
  const scored = rects.groups.flatMap((group) => {
    if (group.id === groupId) {
      return [];
    }
    const x0 = group.strip.x;
    const x1 = group.body.x + group.body.w;
    const y0 = group.strip.y;
    const y1 = group.body.y + group.body.h;
    const past = { left: x1 <= a.x0, right: x0 >= a.x1, top: y1 <= a.y0, bottom: y0 >= aBottom };
    if (!past[side]) {
      return [];
    }
    const across =
      side === 'left'
        ? a.x0 - x1
        : side === 'right'
          ? x0 - a.x1
          : side === 'top'
            ? a.y0 - y1
            : y0 - aBottom;
    const along =
      side === 'left' || side === 'right' ? gap(a.y0, aBottom, y0, y1) : gap(a.x0, a.x1, x0, x1);
    return [{ id: group.id, score: [along, across] as const }];
  });
  scored.sort((p, q) => p.score[0] - q.score[0] || p.score[1] - q.score[1]);
  return scored[0]?.id;
}

/** Switches a split's panes between rows and columns. */
export function flip(state: Layout, splitId: string): Layout {
  const next = structuredClone(state);
  const node = find(next, splitId)?.node;
  if (node?.type !== 'split') {
    return state;
  }
  node.dir = node.dir === 'row' ? 'column' : 'row';
  return normalize(next);
}

/** The reference panel: what sits on the right of the main area, if anything does. */
export function referenceNode(state: Layout): LayoutNode | undefined {
  return state.root.type === 'split' && state.root.dir === 'row'
    ? state.root.children.at(-1)
    : undefined;
}
