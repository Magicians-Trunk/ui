/** The normal form of a layout, which each change to one ends in: with no empty group and no stray fold. */
import { allPanels, edges, find, groupsOf, must, newGroup } from './layout.ts';
import type { Layout, LayoutNode, Split } from './layout.ts';
import { pinnedFirst, setPinned } from './layout-holder.ts';
import { GROUP_ID, take, untie } from './layout-ids.ts';
import { totalWeight } from './layout-lengths.ts';
import { giveRoom, keepShare, openNode, setOwed } from './layout-rooms.ts';
import type { Grows } from './layout-rooms.ts';

/**
 * Drops empty groups but lasting ones, unwraps one-child splits, and flattens a split in a split of
 * its direction. A part that goes leaves its room to the groups that `grows` names.
 */
function normalizeNode(state: Layout, node: LayoutNode, grows?: Grows): LayoutNode | undefined {
  if (node.type === 'group') {
    return node.panels.length > 0 || node.lasting ? node : undefined;
  }
  const total = totalWeight(node);
  const kept: { node: LayoutNode; size: number }[] = [];
  const gone: { id: string; size: number }[] = [];
  node.children.forEach((child, i) => {
    const normal = normalizeNode(state, child, grows);
    const size = node.sizes[i] ?? 1;
    if (normal) {
      kept.push({ node: normal, size });
    } else {
      gone.push({ id: child.id, size });
    }
  });
  const [first] = kept;
  if (!first) {
    return undefined;
  }
  setParts(node, kept);
  if (grows) {
    for (const { id, size } of gone) {
      keepShare(state, id, size / total);
      giveRoom(node, size, grows);
    }
  }
  if (kept.length === 1) {
    return first.node;
  }
  flatten(node);
  // Something has to fill the space: an all-collapsed split gives up its last collapse.
  const last = node.children.at(-1);
  if (last && node.children.every((child) => child.collapsed)) {
    openNode(last, node);
  }
  return node;
}

/** Gives a split its parts, each with its weight, in place. */
function setParts(node: Split, parts: readonly { node: LayoutNode; size: number }[]): void {
  node.children = parts.map((part) => part.node);
  node.sizes = parts.map((part) => part.size);
}

/** Takes the parts of each open split of a split's own direction into it, in place. */
function flatten(node: Split): void {
  let owed = node.owed ?? 0;
  const flat = node.children.flatMap((child, i) => {
    const size = must(node.sizes[i], 'size');
    if (child.type !== 'split' || child.dir !== node.dir || child.collapsed) {
      return [{ node: child, size }];
    }
    const unit = size / totalWeight(child);
    owed += (child.owed ?? 0) * unit;
    return child.children.map((grandchild, j) => ({
      node: grandchild,
      size: must(child.sizes[j], 'size') * unit,
    }));
  });
  setParts(node, flat);
  setOwed(node, owed);
}

/** Puts back what a maximized group folded, and ends its hold on the window. */
export function unmaximize(state: Layout): void {
  for (const id of state.maximized?.folded ?? []) {
    const found = find(state, id);
    if (found) {
      openNode(found.node, found.parent);
    }
  }
  delete state.maximized;
}

/** Lets go of the pins of tabs that have gone, and puts the pinned tabs of each bar first. */
function settlePins(state: Layout, there: readonly string[]): void {
  for (const panel of state.pinned ?? []) {
    if (!there.includes(panel)) {
      setPinned(state, panel, false);
    }
  }
  for (const holder of [...groupsOf(state.root), ...edges.map((edge) => state.drawers[edge])]) {
    holder.panels = pinnedFirst(state, holder.panels);
  }
}

/**
 * The whole window is the root's: it never folds. A maximized group that has gone puts back what
 * it folded, a tie goes with its group or its list, and a pin goes with its tab. A group
 * that goes leaves its room to those that `grows` names, or to the others by their weights.
 */
export function normalize(state: Layout, grows?: Grows): Layout {
  const root = normalizeNode(state, state.root, grows);
  state.root = root ?? newGroup(take(state, GROUP_ID), []);
  if (state.maximized && !find(state, state.maximized.group)) {
    unmaximize(state);
  }
  state.root.collapsed = false;
  const there = [...allPanels(state), ...state.popped.map(({ panel }) => panel)];
  untie(state, there);
  settlePins(state, there);
  return state;
}
