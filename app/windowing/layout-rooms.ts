/**
 * Who gets the room as a part of a split folds, opens, leaves the window or comes back. An app can
 * name the groups that grow (`Fit.grows`), such as those of its editor area. These give the room and
 * take it, so each other group keeps its size. An app that names none shares the room by weight.
 */
import { find, groupsOf, must, newGroup, splitAround } from './layout.ts';
import type { Group, Layout, LayoutNode, Side, Split } from './layout.ts';
import { countOf, GROUP_ID, SPLIT_ID } from './layout-ids.ts';
import { sumOf, totalWeight, weightOf } from './layout-lengths.ts';
import { normalize } from './layout-normalize.ts';

/** Whether a group takes the room that another part of its split leaves. */
export type Grows = (group: Group) => boolean;

/** The places of a split's parts that grow. */
const growersIn = (node: Split, grows: Grows) =>
  node.children.flatMap((child, i) => (groupsOf(child).some(grows) ? [i] : []));

/** Sets what the folded parts of a split owe (`Split.owed`), or that they owe nothing. */
export function setOwed(node: Split, owed: number): void {
  if (owed > 0) {
    node.owed = owed;
  } else {
    delete node.owed;
  }
}

/**
 * Opens a folded node in its split, in place. It pays what the folded parts owe, as far as the
 * others that stay folded do not hold it.
 */
export function openNode(node: LayoutNode, parent: Split | undefined): void {
  if (node.collapsed && parent?.owed !== undefined) {
    const held = sumOf(
      parent.children.map((child, i) =>
        child.collapsed && child !== node ? weightOf(parent, i) : 0,
      ),
    );
    const pays = Math.max(0, parent.owed - held);
    const at = parent.children.indexOf(node);
    parent.sizes[at] = weightOf(parent, at) - pays;
    setOwed(parent, parent.owed - pays);
  }
  node.collapsed = false;
}

/**
 * Gives the parts of a split that grow the weight of one that has gone from it, in place. It pays
 * what the folded parts owe first.
 */
export function giveRoom(node: Split, given: number, grows: Grows): void {
  const growers = growersIn(node, grows);
  const growing = sumOf(growers.map((i) => weightOf(node, i)));
  const owed = node.owed ?? 0;
  const rest = Math.max(0, given - owed);
  for (const i of growers) {
    node.sizes[i] = weightOf(node, i) * (1 + rest / growing);
  }
  setOwed(node, owed - given);
}

/**
 * Keeps the share of its split that a group has as it leaves, for when one with its id comes back.
 * An id that the layout's count made never does.
 */
export function keepShare(state: Layout, id: string, share: number): void {
  if (countOf(id, GROUP_ID) === undefined && countOf(id, SPLIT_ID) === undefined) {
    state.shares = { ...state.shares, [id]: share };
  }
}

/**
 * Where a group that left comes back: with its id, on a side of a part of the window.
 *
 * @public
 */
export interface Return {
  /** The id of the group. */
  id: string;
  /** The part of the window that it comes back beside. */
  beside: string;
  /** The side of that part. */
  side: Side;
}

/**
 * Puts a panel in a group that left the window and comes back with it, at the share that it had. The
 * parts of its split that grow give the room.
 */
export function bringBack(
  state: Layout,
  panel: string,
  { id, beside, side }: Return,
  grows: Grows,
): Layout {
  const share = must(state.shares?.[id], `share of ${id}`);
  const next = structuredClone(state);
  splitAround(next, must(find(next, beside), beside), side, newGroup(id, [panel]));
  const made = must(find(next, id));
  const near = made.index + (side === 'left' || side === 'top' ? 1 : -1);
  const { sizes } = must(made.parent);
  sizes[near] = must(sizes[near]) + must(sizes[made.index]);
  sizes[made.index] = 0;
  normalize(next);
  const { parent, index } = must(find(next, id));
  const split = must(parent);
  split.children.splice(index, 1);
  split.sizes.splice(index, 1);
  const named = growersIn(split, grows);
  const givers = named.length > 0 ? named : split.children.map((_, i) => i);
  const room = sumOf(givers.map((i) => weightOf(split, i)));
  const asked = totalWeight(split) * share;
  const taken = asked < room ? asked : room / 2;
  for (const i of givers) {
    split.sizes[i] = weightOf(split, i) * (1 - taken / room);
  }
  split.children.splice(index, 0, must(made.node));
  split.sizes.splice(index, 0, taken);
  return next;
}
