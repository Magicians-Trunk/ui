import { addPanel, find } from './layout.ts';
import type { DropTarget, Layout } from './layout.ts';
import { groupOf } from './split-window.ts';

/** A place that makes a group of its own for a panel. */
export type NewGroup = Extract<DropTarget, { kind: 'edge' | 'split' }>;

/**
 * Puts a new panel in a group of its own, with a `share` of the room: of the whole window at an
 * edge of it, and of a group's own room on a side of that group. In a window with nothing else in
 * it, the panel's group takes it all.
 */
export function addWithShare(
  state: Layout,
  panel: string,
  target: NewGroup,
  share: number,
): Layout {
  const next = addPanel(state, panel, target);
  const { parent, index } = find(next, groupOf(next, panel)!.id)!;
  if (parent === undefined) {
    return next;
  }
  const { sizes } = parent;
  const beside = target.side === 'left' || target.side === 'top' ? index + 1 : index - 1;
  const giving = sizes.flatMap((_, i) =>
    (target.kind === 'edge' ? i !== index : i === beside) ? [i] : [],
  );
  const given = giving.reduce((sum, i) => sum + sizes[i]!, 0);
  const room = given + sizes[index]!;
  for (const i of giving) {
    sizes[i] = (sizes[i]! / given) * room * (1 - share);
  }
  sizes[index] = room * share;
  return next;
}
