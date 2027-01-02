/**
 * Where a wide window of free splits (`split-window.ts`) draws its panels. It is the one place that
 * works out its geometry, so the window, its edges, its drops and its tests all read the same
 * rects. Each group grows until the groups beside it reach their least. Where the window has too
 * little room for every group at its least, groups fold to their strips, the kept one last, unless
 * the app turns that off.
 */
import { find, groupsOf, must } from './layout.ts';
import type { Group, Layout, Rect } from './layout.ts';
import { computeRects } from './layout-rects.ts';
import type { Fit, Rects, StripRects } from './layout-rects.ts';
import { landedHalf, showGroupRoom, showRoom } from './layout-resize.ts';
import type { Landing } from './layout-resize.ts';

/** What the code works out a wide window's geometry from. */
export interface WindowFit {
  box: Rect;
  /** Whether groups fold by themselves when the window runs short of room. */
  fold: boolean;
  /** The group kept open last: the one that holds the document. */
  keep: string;
  /** A rem, in pixels, as the page draws it now. */
  rem: number;
  /** The height, in rem, that a group's fixed rows under its tab row need. */
  rows?: (group: Group) => number;
  /** The height, in rem, of a group that is as tall as its content. */
  height?: Fit['height'];
  /** The least width, in rem, of a tab in a bar of these panels, as `leastTabOf` gives it. */
  leastTab?: Fit['leastTab'];
  /** How the tab bars show their pinned tabs. */
  pinned?: Fit['pinned'];
  /** Whether a group takes the room that a folded part beside it leaves. */
  grows?: Fit['grows'];
}

/** What the layout draws a wide window by. */
export const fitOf = ({ box: _box, keep, fold, ...sizes }: WindowFit): Fit => ({
  room: { keep, fold },
  ...sizes,
});

/** Everything a wide window draws, where it draws it. */
export function windowRects(layout: Layout, fit: WindowFit): Rects {
  return computeRects(layout, fit.box, fitOf(fit));
}

/** A drop's layout in a wide window, as the picture of the drop showed it (`landedHalf`). */
export function landedIn(next: Layout, landing: Landing, fit: WindowFit): Layout {
  return landedHalf(next, landing, fit.box, fitOf(fit));
}

/** Shows a panel beside a wide window, and makes room for its group as `showRoom` does. */
export function showIn(layout: Layout, panel: string, fit: WindowFit): Layout {
  return showRoom(layout, panel, fit.box, fitOf(fit));
}

/** Shows a group beside a wide window, and makes room for it as `showGroupRoom` does. */
export function showGroupIn(layout: Layout, groupId: string, fit: WindowFit): Layout {
  return showGroupRoom(layout, groupId, fit.box, fitOf(fit));
}

/**
 * The strip a node shows as, if it does: its own, or that of a folded split round it, as a split
 * folds with the last open part of it.
 */
export function stripHolding(layout: Layout, rects: Rects, id: string): StripRects | undefined {
  const strips = new Map(rects.strips.map((each) => [each.id, each]));
  let found = find(layout, id);
  while (found && !strips.has(found.node.id)) {
    found = found.parent && find(layout, found.parent.id);
  }
  return found && strips.get(found.node.id);
}

/**
 * Whether a node shows as a strip, its own or a folded split's, which the person folded or which
 * folded for want of room.
 */
export const foldedIn = (layout: Layout, rects: Rects, id: string) =>
  stripHolding(layout, rects, id) !== undefined;

/**
 * Where a folded group draws its strip: the whole of its own, or its share of a folded split's, one
 * after another along it in the order the split holds them.
 */
export function stripPlace(layout: Layout, strip: StripRects, id: string): Rect {
  const groups = groupsOf(must(find(layout, strip.id)).node);
  const at = groups.findIndex((group) => group.id === id);
  const share = (length: number, k: number) => Math.round((length * k) / groups.length);
  const { x, y, w, h } = strip.rect;
  return strip.upright
    ? { x, w, y: y + share(h, at), h: share(h, at + 1) - share(h, at) }
    : { y, h, x: x + share(w, at), w: share(w, at + 1) - share(w, at) };
}
