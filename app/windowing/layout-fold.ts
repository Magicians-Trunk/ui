/**
 * Folds in the layout: any part of the tree folds to its strip, and a fold of the last open part of
 * a split folds the split. Only the last thing open in the window never folds.
 */

import { find, must, unfoldAround } from './layout.ts';
import type { Layout, LayoutNode } from './layout.ts';

/**
 * What a fold of a node folds: the node itself, or, where nothing else in its split stays open,
 * the split, and so on outward. Nothing, where that reaches the whole window: the last thing open
 * in it never folds.
 */
export function foldOf(state: Layout, id: string): LayoutNode | undefined {
  let found = find(state, id);
  while (found?.parent) {
    const { node, parent } = found;
    if (parent.children.some((child) => child !== node && !child.collapsed)) {
      return node;
    }
    found = find(state, parent.id);
  }
  return undefined;
}

/** Why a node can't fold now, if it can't: it is the last thing open in the window. */
export const FOLD_REFUSED = 'Nothing else in the window is open to take its place';

/** Whether a node can collapse: something else in the window must stay open. */
export const canCollapse = (state: Layout, id: string): boolean => foldOf(state, id) !== undefined;

/**
 * Collapses a node to its strip. Where it is the last open part of its split, the split folds
 * with it, as far out as that goes.
 */
export function collapse(state: Layout, id: string): Layout {
  const folded = foldOf(state, id);
  if (!folded) {
    return state;
  }
  const next = structuredClone(state);
  must(find(next, folded.id)).node.collapsed = true;
  return next;
}

/** Brings a collapsed node back at the size it had, with each split round it that folded with it. */
export function restore(state: Layout, id: string): Layout {
  const next = structuredClone(state);
  unfoldAround(next, id);
  return next;
}
