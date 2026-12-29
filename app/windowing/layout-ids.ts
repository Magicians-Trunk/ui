/** The ids of a layout's parts, which the layout's own count makes. */
import type { Layout, LayoutNode } from './layout.ts';

/** What starts the id of a new group. */
export const GROUP_ID = 'g';
/** What starts the id of a new split. */
export const SPLIT_ID = 's';

/**
 * What starts the id of a window of its own that is not named for its first tab.
 *
 * @public
 */
export const WINDOW_ID = 'w';

/** A new id for the layout, with `prefix`, such as `g` for a group. It counts on in `state`. */
export const take = (state: Layout, prefix: string) => `${prefix}${state.nextId++}`;

/** The count in an id that `take` made with `prefix`, or nothing for any other id. */
export function countOf(id: string, prefix: string): number | undefined {
  const count = id.startsWith(prefix) ? id.slice(prefix.length) : '';
  return /^\d+$/.test(count) ? Number(count) : undefined;
}

/** The id of every group and split in a part of the tree. */
export const idsOf = (node: LayoutNode): string[] => [
  node.id,
  ...(node.type === 'split' ? node.children.flatMap(idsOf) : []),
];

/**
 * Lets go of each tie whose group or list has gone, so that a later one with the same id has none.
 * `panels` are those that the layout has, in the window and in windows of their own.
 */
export function untie(state: Layout, panels: readonly string[]): void {
  const groups = idsOf(state.root);
  const ties = Object.entries(state.ties ?? {}).filter(
    ([list, group]) => panels.includes(list) && groups.includes(group),
  );
  if (ties.length === 0) {
    delete state.ties;
  } else {
    state.ties = Object.fromEntries(ties);
  }
}
