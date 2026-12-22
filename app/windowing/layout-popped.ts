/**
 * A panel popped out of the window into a window of its own, as the Trunk and GrimSpec both let a
 * tab go, so the person can put it somewhere that stays open. The layout keeps it with the group
 * it came from and its window's place and size, so it opens there again. It goes back where it
 * was when the person moves it back or closes its window.
 */
import { addPanel, allPanels, edges, find, groupsOf, locate, must, removePanel } from './layout.ts';
import { take } from './layout-ids.ts';
import type { Bounds, DropTarget, Layout, Popped } from './layout.ts';

/** A drawer's name, as the place a panel came from. */
const DRAWER = 'drawer:';
/**
 * What starts the id of a window of its own that is not named for its first tab.
 *
 * @public
 */
export const WINDOW_ID = 'w';

/** The window a popped panel is in, by its name. */
export const windowOf = (popped: Popped) => popped.window ?? popped.panel;

/** A popped panel, if this one is. */
export const poppedOf = (state: Layout, panel: string): Popped | undefined =>
  state.popped.find((each) => each.panel === panel);

/** Where a panel's window was when it last came back, if it has been in one. */
export const lastPlaceOf = (state: Layout, panel: string): Bounds | undefined =>
  state.lastPlaces?.[panel];

/** A layout that keeps where a popped panel's window is as it comes back, and lets it go. */
function returned(state: Layout, popped: Popped): Layout {
  const left = state.popped.filter((each) => each !== popped);
  const lastPlaces = popped.bounds
    ? { ...state.lastPlaces, [popped.panel]: popped.bounds }
    : state.lastPlaces;
  return { ...state, popped: left, ...(lastPlaces ? { lastPlaces } : {}) };
}

/**
 * Whether a panel can go to a window of its own: it is in the window, and is not all it shows. A
 * lasting group, as the editor area's, keeps the window something to show.
 */
export const canPopOut = (state: Layout, panel: string): boolean =>
  locate(state, panel) !== undefined &&
  (allPanels(state).length > 1 || groupsOf(state.root).some((group) => group.lasting === true));

/**
 * Takes a panel out of the window into a window of its own, at `bounds` if it has a place, or else
 * where its window was the last time.
 */
export function popOut(
  state: Layout,
  panel: string,
  bounds: Bounds | undefined = lastPlaceOf(state, panel),
): Layout {
  if (!canPopOut(state, panel)) {
    return state;
  }
  const from = fromOf(state, panel);
  const next = removePanel(state, panel);
  next.popped = [...next.popped, poppedNew(next, panel, from, bounds)];
  return next;
}

/** Where a panel in the window comes from: its group, or `drawer:` and its drawer's edge. */
export function fromOf(state: Layout, panel: string): string {
  const at = must(locate(state, panel), `panel ${panel}`);
  return at.kind === 'group' ? at.holder.id : `${DRAWER}${at.edge}`;
}

/**
 * A panel in a new window of its own, named for it, unless a window that it left keeps that name
 * for the tabs that joined it there: then the window takes an id of its own from `next`.
 */
function poppedNew(next: Layout, panel: string, from: string, bounds: Bounds | undefined): Popped {
  const taken = next.popped.some((each) => windowOf(each) === panel);
  return {
    panel,
    from,
    ...(bounds ? { bounds } : {}),
    ...(taken ? { window: take(next, WINDOW_ID) } : {}),
  };
}

/**
 * Keeps where a popped panel's window is now, as it moves or changes size, for every tab in that
 * window.
 */
export function placePopped(state: Layout, panel: string, bounds: Bounds): Layout {
  const popped = poppedOf(state, panel);
  if (!popped) {
    return state;
  }
  const name = windowOf(popped);
  return {
    ...state,
    popped: state.popped.map((each) => (windowOf(each) === name ? { ...each, bounds } : each)),
  };
}

/** Where a popped panel goes back to: its drawer, its group if it is still there, or the first. */
function homeOf(state: Layout, from: string): DropTarget {
  const edge = edges.find((each) => from === `${DRAWER}${each}`);
  if (edge) {
    return { kind: 'drawer', edge };
  }
  const group = find(state, from)?.node;
  const groupId = group?.type === 'group' ? group.id : must(groupsOf(state.root)[0], 'group').id;
  return { kind: 'tab', groupId };
}

/** Moves a popped panel back into the window, and shows it where it was. */
export function dock(state: Layout, panel: string): Layout {
  const popped = poppedOf(state, panel);
  if (!popped) {
    return state;
  }
  const rest = returned(state, popped);
  return addPanel(rest, panel, homeOf(rest, popped.from));
}

/**
 * Takes a tab its place keeps itself, not one of the layout's panels, into a window of its own: an
 * open document, whose place holds its documents' tabs. The layout keeps only where it came from
 * and where its window is. The place keeps the tab, where it stood among the others.
 */
export function popOutOwn(
  state: Layout,
  tab: string,
  from: string,
  bounds: Bounds | undefined = lastPlaceOf(state, tab),
): Layout {
  if (poppedOf(state, tab)) {
    return state;
  }
  const next = { ...state };
  next.popped = [...state.popped, poppedNew(next, tab, from, bounds)];
  return next;
}

/** Brings back a tab its place keeps itself: the place shows it again where it stood. */
export function dockOwn(state: Layout, tab: string): Layout {
  const popped = poppedOf(state, tab);
  return popped ? returned(state, popped) : state;
}
