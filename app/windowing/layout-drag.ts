import { activate, edges, find, must, unfoldAround } from './layout.ts';
import { collapse } from './layout-fold.ts';
import type { DropTarget, Edge, Layout, LayoutNode, Rect, Side } from './layout.ts';
import { leastOf } from './layout-lengths.ts';
import { computeRects, drawerRect, sizingOf } from './layout-rects.ts';
import type { Fit, GroupRects, Rects } from './layout-rects.ts';

const inside = (r: Rect, x: number, y: number) =>
  x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** What a drop would do, and where to show it before the person lets go. */
export interface DropHit {
  target: DropTarget;
  /** Where the panel will sit. */
  rect: Rect;
  /** The place between tabs it joins at, when it joins a strip. */
  marker?: Rect;
}

/** The width of the marker between tabs. */
const markerWidth = 4;
/** How far the marker stays in from the top and the bottom of its strip. */
const markerInset = 4;

function tabHit(group: GroupRects, x: number): DropHit {
  const index = group.tabs.filter((tab) => x >= tab.rect.x + tab.rect.w / 2).length;
  const before = group.tabs[index]?.rect.x;
  const last = group.tabs.at(-1)?.rect;
  const at = before ?? (last ? last.x + last.w : group.strip.x);
  return {
    target: { kind: 'tab', groupId: group.id, index },
    rect: group.body,
    marker: {
      x: at - markerWidth / 2,
      y: group.strip.y + markerInset,
      w: markerWidth,
      h: group.strip.h - 2 * markerInset,
    },
  };
}

function bodyHit(group: GroupRects, x: number, y: number, zone: number): DropHit {
  const b = group.body;
  const fx = (x - b.x) / b.w;
  const fy = (y - b.y) / b.h;
  const halfW = Math.round(b.w / 2);
  const halfH = Math.round(b.h / 2);
  const split = (side: Side, rect: Rect): DropHit => ({
    target: { kind: 'split', groupId: group.id, side },
    rect,
  });
  if (fx < zone) {
    return split('left', { ...b, w: halfW });
  }
  if (fx > 1 - zone) {
    return split('right', { ...b, x: b.x + b.w - halfW, w: halfW });
  }
  if (fy < zone) {
    return split('top', { ...b, h: halfH });
  }
  if (fy > 1 - zone) {
    return split('bottom', { ...b, y: b.y + b.h - halfH, h: halfH });
  }
  return { target: { kind: 'tab', groupId: group.id }, rect: b };
}

function drawerZoneAt(area: Rect, x: number, y: number, zone: number): Edge | undefined {
  if (x < area.x + zone) {
    return 'left';
  }
  if (x >= area.x + area.w - zone) {
    return 'right';
  }
  return y >= area.y + area.h - zone ? 'bottom' : undefined;
}

function drawerHit(state: Layout, rects: Rects, edge: Edge): DropHit {
  const drawer = rects.drawers[edge];
  const size = state.drawers[edge].size * rects.rem;
  return {
    target: { kind: 'drawer', edge },
    rect: drawer?.rect ?? drawerRect(edge, size, rects.area),
  };
}

/** A drop at the window's edge that splits the whole window: the new group takes half of it. */
function edgeHit(area: Rect, side: Edge): DropHit {
  const half = { w: Math.round(area.w / 2), h: Math.round(area.h / 2) };
  const rect =
    side === 'left'
      ? { ...area, w: half.w }
      : side === 'right'
        ? { ...area, x: area.x + area.w - half.w, w: half.w }
        : { ...area, y: area.y + area.h - half.h, h: half.h };
  return { target: { kind: 'edge', side }, rect };
}

/**
 * What a frame lets a carried panel land on, when it lets it land on less than everywhere: whether
 * the window's edges take it into a drawer, and which of the other places it may go.
 */
export interface DropRules {
  /** Whether a drop at the window's edge goes into a drawer. With nothing said, it does. */
  drawers?: boolean;
  /**
   * Whether a drop at the window's edge, where no drawer takes it, splits the whole window there,
   * as a new group along that edge. With nothing said, it does not.
   */
  splits?: boolean;
  /**
   * Whether the panel, dropped outside the window, gets a window of its own, where the app gives
   * one. With nothing said, it does.
   */
  leaves?: boolean;
  /** Whether the panel may land on a target. With nothing said, it may land on any. */
  accepts?: (target: DropTarget) => boolean;
}

/**
 * What a drop of `panel` at (x, y) would do. Nothing outside the panels, nothing where the
 * panel already is alone, and nothing the rules refuse: a release there leaves everything as it
 * was.
 */
export function dropTargetAt(
  state: Layout,
  rects: Rects,
  panel: string,
  x: number,
  y: number,
  rules: DropRules = {},
): DropHit | undefined {
  const hit = hitAt(state, rects, panel, x, y, rules.drawers ?? true, rules.splits ?? false);
  return hit && (rules.accepts?.(hit.target) ?? true) ? hit : undefined;
}

function hitAt(
  state: Layout,
  rects: Rects,
  panel: string,
  x: number,
  y: number,
  drawers: boolean,
  splits: boolean,
): DropHit | undefined {
  if (!inside(rects.box, x, y)) {
    return undefined;
  }
  for (const edge of drawers ? edges : []) {
    const drawer = rects.drawers[edge];
    if (!drawer) {
      continue;
    }
    if ((drawer.open && inside(drawer.rect, x, y)) || inside(drawer.rail, x, y)) {
      return drawerHit(state, rects, edge);
    }
  }
  // Strips come before the drawer zones, which would otherwise swallow a tab at the window's edge.
  const collapsed = rects.strips.find((strip) => inside(strip.rect, x, y));
  if (collapsed) {
    const node = find(state, collapsed.id)?.node;
    return node?.type === 'group'
      ? { target: { kind: 'tab', groupId: node.id }, rect: collapsed.rect }
      : undefined;
  }
  const tabs = rects.groups.find((g) => inside(g.strip, x, y));
  if (tabs) {
    return tabHit(tabs, x);
  }
  const zone =
    drawers || splits ? drawerZoneAt(rects.area, x, y, rects.sizes.drawerZone) : undefined;
  if (zone) {
    return drawers ? drawerHit(state, rects, zone) : edgeHit(rects.area, zone);
  }
  const group = rects.groups.find((g) => inside(g.body, x, y));
  if (!group) {
    return undefined;
  }
  const alone = group.tabs.length === 1 && group.tabs[0]?.panel === panel;
  return alone ? undefined : bodyHit(group, x, y, rects.sizes.sideZone);
}

/**
 * Moves the edge between a split's children `index` and `index + 1`. It gives room from the nearest
 * open child on one side to the nearest on the other, past any folded ones. `delta` is the whole
 * distance from where the drag started, in pixels, against the state from then, so it cannot
 * drift. Neither side goes below the least that the layout draws it at (`leastOf`). The split's
 * weights become what it shows. A child that folded for want of room keeps its weight, to open at
 * it again.
 */
export function resizeEdge(
  state: Layout,
  splitId: string,
  index: number,
  delta: number,
  box: Rect,
  fit: Fit = {},
): Layout {
  const next = structuredClone(state);
  const node = find(next, splitId)?.node;
  if (node?.type !== 'split') {
    return state;
  }
  const { nodes, strips } = computeRects(next, box, fit);
  const folded = new Set(strips.map(({ id }) => id));
  const drawn = (child: LayoutNode) => !folded.has(child.id) && nodes[child.id] !== undefined;
  const open = node.children.flatMap((child, i) => (drawn(child) ? [i] : []));
  const before = open.findLast((i) => i <= index);
  const after = open.find((i) => i > index);
  if (before === undefined || after === undefined) {
    return state;
  }
  const [a, b] = [must(node.children[before]), must(node.children[after])];
  const length = (child: LayoutNode) => {
    const rect = must(nodes[child.id]);
    return node.dir === 'row' ? rect.w : rect.h;
  };
  const sizeA = length(a);
  const sizeB = length(b);
  const sizing = sizingOf(fit);
  const [leastA, leastB] = [leastOf(a, node.dir, sizing), leastOf(b, node.dir, sizing)];
  if (sizeA + sizeB < leastA + leastB) {
    return state;
  }
  const moved = Math.max(leastA - sizeA, Math.min(sizeB - leastB, delta));
  const weightOf = (i: number) => {
    const size = node.sizes[i];
    return size !== undefined && Number.isFinite(size) && size > 0 ? size : 1;
  };
  const shown = open.reduce((sum, i) => sum + length(must(node.children[i])), 0);
  const unit = open.reduce((sum, i) => sum + weightOf(i), 0) / shown;
  node.sizes = node.children.map((_, i) => weightOf(i));
  for (const i of open) {
    node.sizes[i] = length(must(node.children[i])) * unit;
  }
  node.sizes[before] = (sizeA + moved) * unit;
  node.sizes[after] = (sizeB - moved) * unit;
  return next;
}

/**
 * Shows a panel as the person asks for it (`activate`). Where the window has too little room to
 * show its group at its least, it makes room. First the groups beside it that folded for want of
 * room fold for good, which shows nothing new. Then those it shares its split with fold to their
 * strips, from the end, until it shows. The group that the room keeps never folds for it, nor
 * does a split beside it.
 */
export const showRoom = (state: Layout, panel: string, box: Rect, fit: Fit = {}): Layout =>
  roomFor(activate(state, panel), panel, box, fit);

/**
 * Shows a group, with each split round it, as a command to show a part of the window does. It
 * makes room for it as `showRoom` does.
 */
export function showGroupRoom(state: Layout, groupId: string, box: Rect, fit: Fit = {}): Layout {
  const next = structuredClone(state);
  unfoldAround(next, groupId);
  const shown = must(find(next, groupId)).node;
  return shown.type === 'group' && shown.active !== null
    ? roomFor(next, shown.active, box, fit)
    : next;
}

/** Folds what shares a split with the group that holds `panel`, as `showRoom` says, until it shows. */
function roomFor(state: Layout, panel: string, box: Rect, fit: Fit): Layout {
  let next = state;
  for (;;) {
    const rects = computeRects(next, box, fit);
    // Shown, its group and every split round it are open: only room can fold it now.
    const strip = rects.strips.find(({ panels }) => panels.includes(panel));
    if (!strip) {
      return next;
    }
    const parent = must(find(next, strip.id)?.parent);
    const open = new Set(rects.groups.map(({ id }) => id));
    const folded = new Set(rects.strips.filter((each) => each.squeezed).map(({ id }) => id));
    const beside = parent.children.filter(
      (child) => child.type === 'group' && child.id !== strip.id && child.id !== fit.room?.keep,
    );
    const giving =
      beside.find((child) => folded.has(child.id)) ??
      beside.findLast((child) => open.has(child.id));
    if (!giving) {
      return next;
    }
    next = collapse(next, giving.id);
  }
}

/** Sets a drawer's size, in rem. The rects work out what the window has room for. */
export function resizeDrawer(state: Layout, edge: Edge, size: number): Layout {
  const next = structuredClone(state);
  next.drawers[edge].size = size;
  return next;
}
