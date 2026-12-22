/** The ids of a layout's parts, which the layout's own count makes. */
import type { Layout, LayoutNode } from './layout.ts';

/** What starts the id of a new group. */
export const GROUP_ID = 'g';
/** What starts the id of a new split. */
export const SPLIT_ID = 's';

/** A new id for the layout, with `prefix`, such as `g` for a group. It counts on in `state`. */
export const take = (state: Layout, prefix: string) => `${prefix}${state.nextId++}`;

/** The id of every group and split in a part of the tree. */
export const idsOf = (node: LayoutNode): string[] => [
  node.id,
  ...(node.type === 'split' ? node.children.flatMap(idsOf) : []),
];
