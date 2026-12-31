/** The normal form of a layout, which each change to one ends in: with no empty group and no stray fold. */
import { allPanels, edges, find, groupsOf, must, newGroup } from './layout.ts';
import type { Layout, LayoutNode } from './layout.ts';
import { pinnedFirst, setPinned } from './layout-holder.ts';
import { GROUP_ID, take, untie } from './layout-ids.ts';

/**
 * Drops empty groups but lasting ones, unwraps one-child splits, and flattens a split in a split of
 * its direction.
 */
function normalizeNode(node: LayoutNode): LayoutNode | undefined {
  if (node.type === 'group') {
    return node.panels.length > 0 || node.lasting ? node : undefined;
  }
  const kept: { node: LayoutNode; size: number }[] = [];
  node.children.forEach((child, i) => {
    const normal = normalizeNode(child);
    if (normal) {
      kept.push({ node: normal, size: node.sizes[i] ?? 1 });
    }
  });
  const [first] = kept;
  if (!first) {
    return undefined;
  }
  if (kept.length === 1) {
    return first.node;
  }
  const flat = kept.flatMap(({ node: child, size }) => {
    if (child.type !== 'split' || child.dir !== node.dir || child.collapsed) {
      return [{ node: child, size }];
    }
    const sum = child.sizes.reduce((a, b) => a + b, 0);
    return child.children.map((grandchild, j) => ({
      node: grandchild,
      size: (size * must(child.sizes[j], 'size')) / sum,
    }));
  });
  node.children = flat.map((entry) => entry.node);
  node.sizes = flat.map((entry) => entry.size);
  // Something has to fill the space: an all-collapsed split gives up its last collapse.
  const last = node.children.at(-1);
  if (last && node.children.every((child) => child.collapsed)) {
    last.collapsed = false;
  }
  return node;
}

/** Puts back what a maximized group folded, and ends its hold on the window. */
export function unmaximize(state: Layout): void {
  for (const id of state.maximized?.folded ?? []) {
    const found = find(state, id);
    if (found) {
      found.node.collapsed = false;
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
 * it folded, a tie goes with its group or its list, and a pin goes with its tab.
 */
export function normalize(state: Layout): Layout {
  const root = normalizeNode(state.root);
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
