/**
 * The windows of their own, each an editor group with its own tab bar, as VS Code's are. A popped
 * panel names the window it shares (`Popped.window`), or else is the only tab of its own, named
 * for it. A window shows one of its tabs at a time. Its tabs keep the order they joined in. Each
 * goes back on its own to where it came from, and the window goes once it holds none.
 */
import { locate, removePanel } from './layout.ts';
import type { Bounds, Layout, Popped } from './layout.ts';
import { canPopOut, fromOf, poppedOf, windowOf } from './layout-popped.ts';

/** A window of its own, by its name: its tabs, the one it shows, and where it is. */
export interface PoppedWindow {
  name: string;
  tabs: string[];
  shows: string;
  bounds?: Bounds;
}

/** The windows of their own, in the order they opened. */
export function poppedWindows(state: Layout): PoppedWindow[] {
  const names = [...new Set(state.popped.map(windowOf))];
  return names.map((name) => {
    const held = state.popped.filter((each) => windowOf(each) === name);
    const shown = held.find((each) => each.shows) ?? held[0]!;
    return {
      name,
      tabs: held.map(({ panel }) => panel),
      shows: shown.panel,
      ...(shown.bounds ? { bounds: shown.bounds } : {}),
    };
  });
}

/** The window a panel is in, if it is in one. */
export function windowHolding(state: Layout, panel: string) {
  const popped = poppedOf(state, panel);
  return popped && poppedWindows(state).find(({ name }) => name === windowOf(popped));
}

/** The popped list with one window's tabs showing only `panel`. */
const showing = (popped: Popped[], name: string, panel: string) =>
  popped.map((each) => {
    if (windowOf(each) !== name) {
      return each;
    }
    const { shows: _, ...rest } = each;
    return each.panel === panel ? { ...rest, shows: true } : rest;
  });

/** Shows a tab of a window of its own, as a click on it does. */
export function showInWindow(state: Layout, panel: string): Layout {
  const popped = poppedOf(state, panel);
  return popped ? { ...state, popped: showing(state.popped, windowOf(popped), panel) } : state;
}

/**
 * Moves a tab into a window of its own that is open, at `index` among its tabs or at the end, and
 * shows it there: a panel from the window, or a tab from another window, which keeps where it
 * came from. A tab its place keeps itself, as an open document, comes with where it came from,
 * and stays out without it. A panel the window can't spare stays.
 */
export function joinWindow(
  state: Layout,
  panel: string,
  name: string,
  { index, from }: { index?: number; from?: string } = {},
): Layout {
  const into = poppedWindows(state).find((each) => each.name === name);
  if (!into || into.tabs.includes(panel)) {
    return state;
  }
  const away = poppedOf(state, panel);
  let next = state;
  let came: string;
  if (away) {
    next = { ...state, popped: state.popped.filter((each) => each !== away) };
    came = away.from;
  } else if (locate(state, panel)) {
    if (!canPopOut(state, panel)) {
      return state;
    }
    came = fromOf(state, panel);
    next = removePanel(state, panel);
  } else if (from === undefined) {
    return state;
  } else {
    came = from;
  }
  const joined: Popped = {
    panel,
    from: came,
    window: name,
    ...(into.bounds ? { bounds: into.bounds } : {}),
  };
  // The window keeps its place among the others, at its first tab.
  const first = next.popped.findIndex((each) => windowOf(each) === name);
  const tabs = next.popped.filter((each) => windowOf(each) === name);
  tabs.splice(index ?? tabs.length, 0, joined);
  const others = next.popped.filter((each) => windowOf(each) !== name);
  others.splice(first, 0, ...tabs);
  return { ...next, popped: showing(others, name, panel) };
}
