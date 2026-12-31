import type { Drawer, Group, Layout } from './layout.ts';

/**
 * Takes a tab out of its group or drawer. The tab beside it shows in place of one that showed, and
 * a group whose preview it was has none.
 */
export function removeFrom(holder: Group | Drawer, panel: string): void {
  const at = holder.panels.indexOf(panel);
  holder.panels.splice(at, 1);
  if (holder.active === panel) {
    holder.active = holder.panels[Math.min(at, holder.panels.length - 1)] ?? null;
  }
  if ('preview' in holder && holder.preview === panel) {
    delete holder.preview;
  }
}

/** Whether the person pinned a tab, in whichever group or window it is. */
export const isPinned = (state: Pick<Layout, 'pinned'>, panel: string): boolean =>
  state.pinned?.includes(panel) === true;

/** The tabs of one bar with the pinned ones first, and else in the order they had. */
export function pinnedFirst(state: Layout, panels: readonly string[]): string[] {
  const pinned = panels.filter((panel) => isPinned(state, panel));
  return [...pinned, ...panels.filter((panel) => !pinned.includes(panel))];
}

/** Pins a tab or unpins it, in `state` itself, and leaves its place as it is. */
export function setPinned(state: Layout, panel: string, pinned: boolean): void {
  const others = state.pinned?.filter((each) => each !== panel) ?? [];
  if (pinned) {
    others.push(panel);
  }
  if (others.length > 0) {
    state.pinned = others;
  } else {
    delete state.pinned;
  }
}

/**
 * Pins or unpins a tab by the place that a move gives it in `panels`, a bar without it. A place
 * among the pinned tabs pins it, one past them unpins it, and one right after the last leaves it.
 */
export function pinByPlace(
  state: Layout,
  panels: readonly string[],
  panel: string,
  index: number,
): void {
  const pins = panels.filter((each) => isPinned(state, each)).length;
  if (index !== pins) {
    setPinned(state, panel, index < pins);
  }
}
