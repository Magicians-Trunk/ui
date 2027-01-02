import { edges, groupsOf, must } from './layout.ts';
import { drawerRect, mainArea, railRect, resizeRect } from './layout-drawer-rects.ts';
import { canCollapse } from './layout-fold.ts';
import { isPinned } from './layout-holder.ts';
import type { Direction, Edge, Group, Layout, LayoutNode, Rect, Split } from './layout.ts';
import { lengths, openIn, openingAt, squeezed } from './layout-lengths.ts';
import { pinnedWidth, rowsOf } from './panel-tabs.ts';
import type { PinnedLook } from './panel-tabs.ts';
import { BASE_REM, metrics, pixels } from './sizes.ts';
import type { Metrics } from './sizes.ts';

/**
 * Where a panel's tab is drawn, in pixels.
 *
 * @public
 */
export interface TabRect {
  panel: string;
  rect: Rect;
}

/** Where an editor group is drawn, in pixels: its tab bar, its body and each tab. */
export interface GroupRects {
  id: string;
  strip: Rect;
  body: Rect;
  /** The browser bar of the active tab, when that tab has one. */
  bar: Rect | undefined;
  tabs: TabRect[];
  /** How many of its tabs, from the first, are pinned, and whether those have a row of their own. */
  pins: { count: number; ownRow: boolean };
  active: string | null;
  canCollapse: boolean;
  /** The split this group is a pane of, which a button can switch between rows and columns. */
  stack: { splitId: string; dir: Direction } | undefined;
}

/** Where a folded group or split is drawn as its strip, in pixels. */
export interface StripRects {
  id: string;
  rect: Rect;
  panels: string[];
  /** A strip in a row stands upright, with a rotated label. */
  upright: boolean;
  /**
   * Whether it is folded only because the window has too little room to show it at a panel's
   * least, not by the person: it opens again as the room comes back.
   */
  squeezed: boolean;
}

/** Where a sash between two parts of a split is drawn, in pixels, and whether it moves. */
export interface GutterRects {
  splitId: string;
  index: number;
  dir: Direction;
  enabled: boolean;
  /** Whether a drag of it can open a folded part beside it. */
  opens: boolean;
  rect: Rect;
  /** How far along its split the edge sits, as a percentage, for a screen reader to say. */
  share: number;
}

/**
 * Where a panel is drawn, in pixels, whether it shows, and what holds it.
 *
 * @public
 */
export interface PanelRects {
  rect: Rect;
  visible: boolean;
  place: 'tab' | 'collapsed' | 'drawer';
  holder: string;
}

/**
 * Where a drawer is drawn, in pixels: open over the layout, or as the strip it leaves.
 *
 * @public
 */
export interface DrawerRects {
  edge: Edge;
  rect: Rect;
  strip: Rect;
  body: Rect;
  bar: Rect | undefined;
  tabs: TabRect[];
  /** The strip on the window's edge that a closed drawer leaves. */
  rail: Rect;
  /** The band beside the drawer that resizes it. */
  resize: Rect;
  open: boolean;
  active: string | null;
  panels: string[];
}

/** Where everything in a window is drawn, in pixels, as the layout and the window's box say. */
export interface Rects {
  box: Rect;
  area: Rect;
  groups: GroupRects[];
  strips: StripRects[];
  gutters: GutterRects[];
  nodes: Record<string, Rect>;
  panels: Record<string, PanelRects>;
  drawers: Partial<Record<Edge, DrawerRects>>;
  /** The sizes it was drawn to, in pixels, which its drops measure by too. */
  sizes: Metrics;
  /** A rem, in pixels, as it was drawn. */
  rem: number;
}

/** One row of tabs, the first `pins` of them pinned: the others share the room that those leave. */
function rowOfTabs(
  row: Rect,
  panels: readonly string[],
  pins: number,
  { px, leastTab, pinnedTab }: Sizing,
): TabRect[] {
  const fixed = pinnedTab === undefined ? 0 : pins;
  const room = Math.max(0, row.w - px.rowControls - fixed * (pinnedTab ?? 0));
  const width = Math.round(
    Math.min(px.maxTab, Math.max(leastTab(panels), room / Math.max(1, panels.length - fixed))),
  );
  let { x } = row;
  return panels.map((panel, i) => {
    const w = i < fixed ? Math.round(pinnedTab!) : width;
    const rect = { x, y: row.y, w, h: row.h };
    x += w;
    return { panel, rect };
  });
}

/** Every tab of a bar, in one row, or with the pinned ones in a row of their own over the others. */
function tabsIn(strip: Rect, panels: string[], sizing: Sizing) {
  const count = sizing.pinsOf(panels);
  const ownRow = sizing.tabRows(panels) === 2;
  const h = sizing.px.row;
  const under = { ...strip, y: strip.y + h, h };
  const tabs = ownRow
    ? [
        ...rowOfTabs({ ...strip, h }, panels.slice(0, count), count, sizing),
        ...rowOfTabs(under, panels.slice(count), 0, sizing),
      ]
    : rowOfTabs(strip, panels, count, sizing);
  return { tabs, pins: { count, ownRow } };
}

/** Cuts a tab strip and body out of a place, and works out each panel's page under them. */
function tabbed(
  rect: Rect,
  panels: string[],
  active: string | null,
  bars: ReadonlySet<string>,
  sizing: Sizing,
) {
  const { px } = sizing;
  const h = px.row * sizing.tabRows(panels);
  const strip = { ...rect, h };
  const body = { ...rect, y: rect.y + h, h: Math.max(0, rect.h - h) };
  const page = (panel: string): Rect =>
    bars.has(panel)
      ? { ...body, y: body.y + px.browserBar, h: Math.max(0, body.h - px.browserBar) }
      : body;
  const bar = active !== null && bars.has(active) ? { ...body, h: px.browserBar } : undefined;
  return { strip, body, bar, page, ...tabsIn(strip, panels, sizing) };
}

/** What the window does when it has too little room for every group at its least. */
export interface Room {
  /** The group folded last, if one is. */
  keep?: string;
  /** Whether groups fold to their strips for want of room, as they do unless told not to. */
  fold?: boolean;
}

/** What a frame draws its layout by, besides its box. */
export interface Fit {
  /** The panels with a browser bar above their page. */
  bars?: ReadonlySet<string>;
  /** What the window does short of room. */
  room?: Room;
  /** A rem, in pixels, as the page draws it now. With nothing said, the browser's own. */
  rem?: number;
  /**
   * The height, in rem, that a group's fixed rows under its tab row need, such as an editor's
   * modes, toolbar and footer. The group is never drawn shorter than its tab row and these.
   */
  rows?: (group: Group) => number;
  /**
   * The height, in rem, of a group that is as tall as its content, one tab row included. A row of
   * pinned tabs over that one adds to it. That is then the least that the group is drawn at, in
   * place of the base least. With nothing given for a group, it has the base least.
   */
  height?: (group: Group) => number | undefined;
  /**
   * The least width, in rem, of a tab in a bar of these panels, as `leastTabOf` gives it for their
   * tabs. With nothing said, `minTab`.
   */
  leastTab?: (panels: readonly string[]) => number;
  /** How the tab bars show their pinned tabs, as the app gives it to each bar too. */
  pinned?: PinnedLook;
  /**
   * Whether a group takes the room that a folded part beside it leaves, as an editor area does. The
   * other groups then keep their lengths. With nothing said, every group takes its share of it.
   */
  grows?: (group: Group) => boolean;
}

/** What the geometry measures by: the sizes in pixels, and the height each group's rows need. */
export interface Sizing {
  px: Metrics;
  /** The height, in pixels, that a group's fixed rows under its tab bar need. */
  rows: (group: Group) => number;
  /** The height, in pixels, of a group that is as tall as its content. */
  height: (group: Group) => number | undefined;
  /** The least width, in pixels, of a tab in a bar of these panels. */
  leastTab: (panels: readonly string[]) => number;
  /** The width of a pinned tab, in pixels, where that is not the width of any other tab. */
  pinnedTab: number | undefined;
  /** How many of a bar's panels are pinned. */
  pinsOf: (panels: readonly string[]) => number;
  /** How many rows of tabs a bar of these panels has: 2 where the pinned ones have their own. */
  tabRows: (panels: readonly string[]) => 1 | 2;
  /** Whether a part of the window has a group that takes the room of a folded part beside it. */
  grows: (node: LayoutNode) => boolean;
}

/** The pixels a fit measures by, and the pins of `state`. */
export function sizingOf(
  { rem = BASE_REM, rows, height, leastTab, pinned, grows = () => true }: Fit,
  state: Pick<Layout, 'pinned'>,
): Sizing {
  const px = pixels(rem);
  const width = pinnedWidth(pinned?.size);
  const pinsOf = (panels: readonly string[]) =>
    panels.filter((panel) => isPinned(state, panel)).length;
  const tabRows = (panels: readonly string[]) => rowsOf(panels.length, pinsOf(panels), pinned);
  return {
    px,
    rows: (group) => (rows?.(group) ?? 0) * rem,
    height: (group) => {
      const own = height?.(group);
      const more = px.row * (tabRows(group.panels) - 1);
      return own === undefined ? undefined : Math.ceil(own * rem) + more;
    },
    leastTab: (panels) => (leastTab?.(panels) ?? metrics.minTab) * rem,
    pinnedTab: width === undefined ? undefined : width * rem,
    pinsOf,
    tabRows,
    grows: (node) => groupsOf(node).some(grows),
  };
}

interface Placing {
  state: Layout;
  out: Rects;
  bars: ReadonlySet<string>;
  room: Room;
  sizing: Sizing;
  parent: Split | undefined;
}

/** Draws a node as its strip, which the person folded or which folded for want of room. */
function stripOf(node: LayoutNode, rect: Rect, context: Placing, squeeze: boolean): void {
  const { out, parent } = context;
  const panels = groupsOf(node).flatMap((g) => g.panels);
  out.strips.push({
    id: node.id,
    rect,
    panels,
    upright: parent?.dir !== 'column',
    squeezed: squeeze,
  });
  for (const panel of panels) {
    out.panels[panel] = { rect, visible: false, place: 'collapsed', holder: node.id };
  }
}

function placeGroup(node: Group, rect: Rect, context: Placing): void {
  const { out, parent, state, bars, sizing } = context;
  const { strip, body, bar, page, tabs, pins } = tabbed(
    rect,
    node.panels,
    node.active,
    bars,
    sizing,
  );
  out.groups.push({
    id: node.id,
    strip,
    body,
    bar,
    tabs,
    pins,
    active: node.active,
    canCollapse: canCollapse(state, node.id),
    stack: parent && { splitId: parent.id, dir: parent.dir },
  });
  for (const panel of node.panels) {
    out.panels[panel] = {
      rect: page(panel),
      visible: panel === node.active,
      place: 'tab',
      holder: node.id,
    };
  }
}

/**
 * Lays a split's children along it: those folded as strips, and those shown, which take the rest
 * by their weights.
 */
function placeSplit(node: Split, rect: Rect, context: Placing): void {
  const { out, sizing } = context;
  const { px } = sizing;
  const row = node.dir === 'row';
  const total = row ? rect.w : rect.h;
  const open = openIn(node);
  const folded = squeezed(node, open, total, context.room, sizing);
  const shown = node.children.flatMap((_, i) => (open[i] && !folded.has(i) ? [i] : []));
  const sized = lengths(node, shown, total, sizing);
  const drawnNow = {
    node,
    lengthOf: (i: number) => sized[shown.indexOf(i)],
    total,
    room: context.room,
    sizing,
  };
  const start = row ? rect.x : rect.y;
  const end = start + total;
  let at = start;
  node.children.forEach((child, i) => {
    const k = shown.indexOf(i);
    const next = node.children[i + 1];
    const stop = next ? Math.min(end, at + (k === -1 ? px.row : must(sized[k]))) : end;
    const size = Math.max(0, stop - at);
    const part = row ? { ...rect, x: at, w: size } : { ...rect, y: at, h: size };
    // Drawn open, as the last of a split whose children were all folded.
    const drawn = open[i] && child.collapsed ? { ...child, collapsed: false } : child;
    place(drawn, part, { ...context, parent: node }, folded.has(i));
    at = stop;
    if (next) {
      const width = Math.max(0, Math.min(px.gutter, end - at));
      out.gutters.push({
        splitId: node.id,
        index: i,
        dir: node.dir,
        // It gives room from one open part to another, past any folded ones between them.
        enabled: shown.some((each) => each <= i) && shown.some((each) => each > i),
        opens: [-total, total].some((delta) => openingAt(drawnNow, i, delta) !== undefined),
        share: total > 0 ? Math.round((100 * (at - start)) / total) : 0,
        rect: row ? { ...rect, x: at, w: width } : { ...rect, y: at, h: width },
      });
      at += width;
    }
  });
}

function place(node: LayoutNode, rect: Rect, context: Placing, squeeze = false): void {
  context.out.nodes[node.id] = rect;
  if (node.collapsed || squeeze) {
    stripOf(node, rect, context, squeeze);
  } else if (node.type === 'group') {
    placeGroup(node, rect, context);
  } else {
    placeSplit(node, rect, context);
  }
}

/**
 * Turns a state into pixels inside `box`: the one place that works out sizes. `fit` holds the
 * panels with a browser bar, what the window does short of room, the page's rem, and what each
 * group's rows need.
 */
export function computeRects(state: Layout, box: Rect, fit: Fit = {}): Rects {
  const sizing = sizingOf(fit, state);
  const { px } = sizing;
  const bars = fit.bars ?? new Set<string>();
  const area = mainArea(state, box, px.row);
  const out: Rects = {
    box,
    area,
    groups: [],
    strips: [],
    gutters: [],
    nodes: {},
    panels: {},
    drawers: {},
    sizes: px,
    rem: fit.rem ?? BASE_REM,
  };
  place(state.root, area, { state, out, bars, room: fit.room ?? {}, sizing, parent: undefined });
  for (const edge of edges) {
    const drawer = state.drawers[edge];
    if (drawer.panels.length === 0) {
      continue;
    }
    const limit = (edge === 'bottom' ? area.h : area.w) - px.least;
    const size = Math.max(px.minDrawer, Math.min(drawer.size * out.rem, limit));
    const rect = drawerRect(edge, size, area);
    const { strip, body, bar, page, tabs } = tabbed(
      rect,
      drawer.panels,
      drawer.active,
      bars,
      sizing,
    );
    out.drawers[edge] = {
      edge,
      rect,
      strip,
      body,
      bar,
      tabs,
      rail: railRect(edge, box, area, px.row),
      resize: resizeRect(edge, rect, px.drawerEdge),
      open: drawer.open,
      active: drawer.active,
      panels: drawer.panels,
    };
    for (const panel of drawer.panels) {
      out.panels[panel] = {
        rect: page(panel),
        visible: drawer.open && panel === drawer.active,
        place: 'drawer',
        holder: edge,
      };
    }
  }
  return out;
}
