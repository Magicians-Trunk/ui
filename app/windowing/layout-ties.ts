/**
 * A list tied to an editor group: what the person chooses in the list opens in that group, whichever
 * group is active. A tie names the group and never what it shows, so it lasts as the group's tabs
 * change. It goes with its group and with its list. A list with no tie opens in the active editor
 * group.
 */
import { groupsOf } from './layout.ts';
import type { Group, Layout } from './layout.ts';

/** The group that a list is tied to, while the layout has it. */
export function tiedGroup(state: Layout, list: string): Group | undefined {
  return groupsOf(state.root).find(({ id }) => id === state.ties?.[list]);
}

/** Ties a list to a group, by its id. With none, the list follows the active editor group again. */
export function tieList(state: Layout, list: string, group: string | undefined): Layout {
  const { ties: was, ...rest } = state;
  const others = Object.entries(was ?? {}).filter(([each]) => each !== list);
  const ties = [...others, ...(group === undefined ? [] : [[list, group] as const])];
  return ties.length === 0 ? rest : { ...rest, ties: Object.fromEntries(ties) };
}
