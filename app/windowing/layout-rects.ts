import { edges, groupsOf, must } from './layout.ts';
import { canCollapse } from './layout-fold.ts';
import type { Direction, Edge, Group, Layout, LayoutNode, Rect, Split } from './layout.ts';
import { lengths, openIn, openingAt, squeezed } from './layout-lengths.ts';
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

function tabsIn(strip: Rect, panels: string[], { px, leastTab }: Sizing): TabRect[] {
  const room = Math.max(0, strip.w - px.rowControls);
  const width = Math.round(
    Math.min(px.maxTab, Math.max(leastTab(panels), room / Math.max(1, panels.length))),
  );
  return panels.map((panel, i) => ({
    panel,
    rect: { x: strip.x + i * width, y: strip.y, w: width, h: strip.h },
  }));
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
  const strip = { ...rect, h: px.row };
  const body = { ...rect, y: rect.y + px.row, h: Math.max(0, rect.h - px.row) };
  const page = (panel: string): Rect =>
    bars.has(panel)
      ? { ...body, y: body.y + px.browserBar, h: Math.max(0, body.h - px.browserBar) }
      : body;
  const bar = active !== null && bars.has(active) ? { ...body, h: px.browserBar } : undefined;
  return { strip, body, bar, page, tabs: tabsIn(strip, panels, sizing) };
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
   * The height, in rem, of a group that is as tall as its content, its tab row included. That is
   * then the least that the group is drawn at, in place of the base least. With nothing given for a
   * group, it has the base least.
   */
  height?: (group: Group) => number | undefined;
  /**
   * The least width, in rem, of a tab in a bar of these panels, as `leastTabOf` gives it for their
   * tabs. With nothing said, `minTab`.
   */
  leastTab?: (panels: readonly string[]) => number;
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
}

/** The pixels a fit measures by. */
export function sizingOf({ rem = BASE_REM, rows, height, leastTab }: Fit = {}): Sizing {
  return {
    px: pixels(rem),
    rows: (group) => (rows?.(group) ?? 0) * rem,
    height: (group) => {
      const own = height?.(group);
      return own === undefined ? undefined : Math.ceil(own * rem);
    },
    leastTab: (panels) => (leastTab?.(panels) ?? metrics.minTab) * rem,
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
  const { strip, body, bar, page, tabs } = tabbed(rect, node.panels, node.active, bars, sizing);
  out.groups.push({
    id: node.id,
    strip,
    body,
    bar,
    tabs,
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
  const count = node.children.length;
  const total = row ? rect.w : rect.h;
  const open = openIn(node);
  const folded = squeezed(node, open, total, context.room, sizing);
  const shown = node.children.flatMap((_, i) => (open[i] && !folded.has(i) ? [i] : []));
  const strips = (count - shown.length) * px.row;
  const free = Math.max(0, total - (count - 1) * px.gutter - strips);
  const sized = lengths(node, shown, free, sizing);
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

/** Where an open drawer of `size` pixels is drawn at its edge of the area. */
export function drawerRect(edge: Edge, size: number, area: Rect): Rect {
  if (edge === 'left') {
    return { ...area, w: size };
  }
  if (edge === 'right') {
    return { ...area, x: area.x + area.w - size, w: size };
  }
  return { ...area, y: area.y + area.h - size, h: size };
}

function railRect(edge: Edge, box: Rect, area: Rect, s: number): Rect {
  if (edge === 'left') {
    return { ...box, w: s };
  }
  if (edge === 'right') {
    return { ...box, x: box.x + box.w - s, w: s };
  }
  return { ...area, y: box.y + box.h - s, h: s };
}

function resizeRect(edge: Edge, rect: Rect, band: number): Rect {
  if (edge === 'left') {
    return { ...rect, x: rect.x + rect.w, w: band };
  }
  if (edge === 'right') {
    return { ...rect, x: rect.x - band, w: band };
  }
  return { ...rect, y: rect.y - band, h: band };
}

/** The main area: the box, less the strips of the drawers that hold something. */
function mainArea(state: Layout, box: Rect, s: number): Rect {
  const rail = (edge: Edge) => (state.drawers[edge].panels.length > 0 ? s : 0);
  return {
    x: box.x + rail('left'),
    y: box.y,
    w: box.w - rail('left') - rail('right'),
    h: box.h - rail('bottom'),
  };
}

/**
 * Turns a state into pixels inside `box`: the one place that works out sizes. `fit` holds the
 * panels with a browser bar, what the window does short of room, the page's rem, and what each
 * group's rows need.
 */
export function computeRects(state: Layout, box: Rect, fit: Fit = {}): Rects {
  const sizing = sizingOf(fit);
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
