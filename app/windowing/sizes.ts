/**
 * Every size the windowing draws to, in rem, so that each follows the page's text size. A retune of
 * one is one edit here. The stylesheet's own, `windowing-sizes.css`, sets those it draws
 * with under the same names, and a test checks that the two agree.
 *
 * - `PANES_BESIDE` (64rem, the stylesheet's `panes-beside`): from this window width the groups sit
 *   beside each other as the layout splits them. In a narrower window, the group that holds the
 *   document fills the window, and each other group leaves a strip on the window's edge and slides
 *   over from it. Nuxt UI's dashboard hides a pane beside the document below its own `lg`, also
 *   64rem, which this has to match.
 * - `metrics.row` (the stylesheet's `--windowing-row`): the one height of every group's tab row and
 *   of every strip. The page draws the rows at it, and the drops find a tab row by it.
 *
 * The pointer and the window's box arrive in pixels. The geometry works in them, and `pixels` turns
 * these sizes into them at the page's rem.
 */

/** From this window width, in rem, the groups sit beside each other. */
export const PANES_BESIDE = 64;

/** The media query for a window wide enough for the groups beside each other. */
export const WIDE = `(min-width: ${PANES_BESIDE}rem)`;

/** Every size the windowing draws to, in rem, but `sideZone`, which is a share. */
export const metrics = {
  /** The height of every group's tab row, and the thickness of every strip. */
  row: 2.25,
  /** An outside page's browser bar. */
  browserBar: 2.5,
  /** The edge between two parts of a split. */
  gutter: 0.375,
  /** Room at the end of a tab row for its buttons. */
  rowControls: 4.5,
  /**
   * The least and the most width of a tab, which share their row alike between the two. A tab that
   * shows its name takes `minNamedTab` at least, so the name reads. One in a bar that can show
   * symbols in place of names takes `minTab`.
   */
  minTab: 2.75,
  minNamedTab: 6,
  maxTab: 11.25,
  /** The width of a pinned tab that shows a part of its name, and of one that shows a symbol alone. */
  shrunkTab: 5,
  compactTab: 2.375,
  /** The least that the layout draws any group at, across and along. */
  least: 10,
  /** The share of a panel's sides where a drop splits it. */
  sideZone: 0.25,
  /** How near the edge of the panels a drop goes to a drawer. */
  drawerZone: 1.5,
  minDrawer: 15,
  /** The drawer's resize edge, which is also the band its shadow shows in. */
  drawerEdge: 0.5,
  defaultDrawer: 28.75,
  /** How far one arrow key moves an edge between panels. */
  step: 1,
  /** How far a press moves before it carries what it pressed, rather than click it. */
  carryAfter: 0.25,
  /** The width of the marker between tabs, where a drop joins them. */
  markerWidth: 0.25,
  /** How far the marker stays in from the top and the bottom of its tab row. */
  markerInset: 0.25,
  /** How far beside the pointer, and above or below it, the words of a drop show. */
  dropWords: 0.75,
};

/** The windowing's sizes, each in the unit that its use says: rem in `metrics`, pixels from `pixels`. */
export type Metrics = typeof metrics;

/** A rem, in pixels, where the page sets no other size: the browser's own. */
export const BASE_REM = 16;

/** How many times `BASE_REM` the theme makes a page's root, as `main.css` sets it. */
export const ROOT_SCALE = 1.125;

/** The sizes in pixels, at `rem` pixels to the rem, as the geometry works in them. */
export function pixels(rem: number = BASE_REM): Metrics {
  const px = (size: number) => size * rem;
  return {
    row: px(metrics.row),
    browserBar: px(metrics.browserBar),
    gutter: px(metrics.gutter),
    rowControls: px(metrics.rowControls),
    minTab: px(metrics.minTab),
    minNamedTab: px(metrics.minNamedTab),
    maxTab: px(metrics.maxTab),
    shrunkTab: px(metrics.shrunkTab),
    compactTab: px(metrics.compactTab),
    least: px(metrics.least),
    sideZone: metrics.sideZone,
    drawerZone: px(metrics.drawerZone),
    minDrawer: px(metrics.minDrawer),
    drawerEdge: px(metrics.drawerEdge),
    defaultDrawer: px(metrics.defaultDrawer),
    step: px(metrics.step),
    carryAfter: px(metrics.carryAfter),
    markerWidth: px(metrics.markerWidth),
    markerInset: px(metrics.markerInset),
    dropWords: px(metrics.dropWords),
  };
}
