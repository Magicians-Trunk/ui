/**
 * Pinned tabs: the tabs that a person keeps at the start of their bar, which the closes of several
 * tabs leave open. Each is a pure function of the layout.
 */
import { keepTab } from './layout-preview.ts';
import { locate } from './layout.ts';
import type { Layout } from './layout.ts';
import { isPinned, pinnedFirst, setPinned } from './layout-holder.ts';
import { poppedOf, windowOf } from './layout-popped.ts';
import { poppedInOrder } from './layout-popped-windows.ts';

export { isPinned, pinnedFirst } from './layout-holder.ts';

/** Puts the pinned tabs first in the bar that holds `panel`, in `state` itself. */
function settle(state: Layout, panel: string): void {
  const at = locate(state, panel);
  if (at) {
    at.holder.panels = pinnedFirst(state, at.holder.panels);
    return;
  }
  const name = windowOf(poppedOf(state, panel)!);
  const tabs = poppedInOrder(
    state,
    state.popped.filter((each) => windowOf(each) === name),
  );
  state.popped = state.popped.map((each) => (windowOf(each) === name ? tabs.shift()! : each));
}

/** Pins a tab after the last pinned one of its bar, and keeps it if it was a preview. */
export function pinTab(state: Layout, panel: string): Layout {
  if (isPinned(state, panel) || !(locate(state, panel) ?? poppedOf(state, panel))) {
    return state;
  }
  const next = structuredClone(keepTab(state, panel));
  setPinned(next, panel, true);
  settle(next, panel);
  return next;
}

/** Unpins a tab, which becomes the first of its bar that is not pinned. */
export function unpinTab(state: Layout, panel: string): Layout {
  if (!isPinned(state, panel)) {
    return state;
  }
  const next = structuredClone(state);
  setPinned(next, panel, false);
  settle(next, panel);
  return next;
}

/**
 * A layout with these tabs pinned, as far as it holds them, and no other. Each stands before the
 * others of its bar, in the order that it had there.
 */
export function pinnedAs(state: Layout, pins: readonly string[]): Layout {
  const next = structuredClone(state);
  delete next.pinned;
  const there = pins.filter((panel) => locate(next, panel) ?? poppedOf(next, panel));
  for (const panel of there) {
    setPinned(next, panel, true);
  }
  for (const panel of there) {
    settle(next, panel);
  }
  return next;
}

/** Those of `panels` that a close of several tabs takes: the ones that are not pinned. */
export const unpinnedOf = (state: Layout, panels: readonly string[]): string[] =>
  panels.filter((panel) => !isPinned(state, panel));
