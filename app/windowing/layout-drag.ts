import { activate, edges, find, locate, must, unfoldAround } from './layout.ts';
import { collapse } from './layout-fold.ts';
import type { DropTarget, Edge, Layout, Rect, Side } from './layout.ts';
import { leastOf, openingAt, weightOf } from './layout-lengths.ts';
import type { DrawnSplit } from './layout-lengths.ts';
import { computeRects, drawerRect, sizingOf } from './layout-rects.ts';
import type { Fit, GroupRects, Rects } from './layout-rects.ts';
import type { Metrics } from './sizes.ts';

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

function tabHit(group: GroupRects, x: number, { markerWidth, markerInset }: Metrics): DropHit {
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
    return tabHit(tabs, x, rects.sizes);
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

/** A copy of a layout to change, and how it draws the split `splitId` now, if it does. */
function hold(state: Layout, splitId: string, box: Rect, fit: Fit) {
  const next = structuredClone(state);
  const node = find(next, splitId)?.node;
  const { nodes, strips } = computeRects(next, box, fit);
  const rect = nodes[splitId];
  if (node?.type !== 'split' || !rect) {
    return undefined;
  }
  const folded = new Set(strips.map(({ id }) => id));
  const along = (each: Rect) => (node.dir === 'row' ? each.w : each.h);
  const drawn: DrawnSplit = {
    node,
    lengthOf: (i) => {
      const { id } = must(node.children[i]);
      const child = nodes[id];
      return child && !folded.has(id) ? along(child) : undefined;
    },
    total: along(rect),
    room: fit.room ?? {},
    sizing: sizingOf(fit),
  };
  return { next, drawn };
}

/**
 * Gives a split the weights of what it shows, with `changed` lengths, in pixels, in place of some.
 * A child that shows no length keeps its weight, to open at it again.
 */
function weigh({ node, lengthOf }: DrawnSplit, changed: ReadonlyMap<number, number>): void {
  const now = node.children.map((_, i) => lengthOf(i));
  const weights = node.children.map((_, i) => weightOf(node, i));
  const sum = (of: (i: number) => number) =>
    now.reduce<number>((all, length, i) => all + (length === undefined ? 0 : of(i)), 0);
  const unit = sum((i) => must(weights[i])) / sum((i) => must(now[i]));
  node.sizes = weights.map((weight, i) => {
    const length = changed.get(i) ?? now[i];
    return length === undefined ? weight : length * unit;
  });
}

/** The nearest open child on each side of an edge of a drawn split, with its length, if each side has one. */
function openBeside({ node, lengthOf }: DrawnSplit, index: number) {
  const open = node.children.flatMap((_, i) => (lengthOf(i) === undefined ? [] : [i]));
  const before = open.findLast((i) => i <= index);
  const after = open.find((i) => i > index);
  return before === undefined || after === undefined
    ? undefined
    : { before, after, sizeA: must(lengthOf(before)), sizeB: must(lengthOf(after)) };
}

/** Moves an edge of a drawn split between its open children, and says whether it moved. */
function resizeDrawn(drawn: DrawnSplit, index: number, delta: number): boolean {
  const { node, sizing } = drawn;
  const beside = openBeside(drawn, index);
  if (!beside) {
    return false;
  }
  const { before, after, sizeA, sizeB } = beside;
  const least = (i: number) => leastOf(must(node.children[i]), node.dir, sizing);
  const [leastA, leastB] = [least(before), least(after)];
  if (sizeA + sizeB < leastA + leastB) {
    return false;
  }
  const moved = Math.max(leastA - sizeA, Math.min(sizeB - leastB, delta));
  weigh(
    drawn,
    new Map([
      [before, sizeA + moved],
      [after, sizeB - moved],
    ]),
  );
  return true;
}

/**
 * Moves the edge between a split's children `index` and `index + 1`. It gives room from the nearest
 * open child on one side to the nearest on the other, past any folded ones. `delta` is the whole
 * distance from where the move started, in pixels, against the state from then, so it cannot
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
  const held = hold(state, splitId, box, fit);
  return held && resizeDrawn(held.drawn, index, delta) ? held.next : state;
}

/**
 * Gives the two open children beside an edge of a split the same room, as a double-click on the edge
 * does. Every other child keeps its own.
 */
export function evenEdge(
  state: Layout,
  splitId: string,
  index: number,
  box: Rect,
  fit: Fit = {},
): Layout {
  const held = hold(state, splitId, box, fit);
  const beside = held && openBeside(held.drawn, index);
  return beside && resizeDrawn(held.drawn, index, (beside.sizeB - beside.sizeA) / 2)
    ? held.next
    : state;
}

/**
 * Drags the edge between a split's children `index` and `index + 1`. Between two open ones, it
 * resizes them as `resizeEdge` does. Beside a folded one, a drag away from it opens it, once the drag
 * gives it its least, and it then follows the pointer (`openingAt`). Until then, nothing moves.
 * `delta` is against the state from the drag's start, so a drag back folds it again.
 */
export function dragEdge(
  state: Layout,
  splitId: string,
  index: number,
  delta: number,
  box: Rect,
  fit: Fit = {},
): Layout {
  const held = hold(state, splitId, box, fit);
  if (!held) {
    return state;
  }
  const { next, drawn } = held;
  const { node, lengthOf } = drawn;
  const beside = [index, index + 1].filter((i) => i in node.children);
  if (beside.every((i) => lengthOf(i) !== undefined)) {
    return resizeDrawn(drawn, index, delta) ? next : state;
  }
  const opening = openingAt(drawn, index, delta);
  if (!opening) {
    return state;
  }
  const { opens, gives, length, left } = opening;
  weigh(drawn, new Map([[opens, length], ...(left === undefined ? [] : [[gives, left] as const])]));
  const { id } = must(node.children[opens]);
  unfoldAround(next, id);
  must(node.children[gives]).collapsed = left === undefined;
  // The others that folded for want of room would take this one's: they fold for good, until it shows.
  return roomFor(next, id, box, fit);
}

/** The weight and the fold of each child of a split. */
export interface SplitShares {
  splitId: string;
  children: { id: string; size: number; collapsed: boolean }[];
}

/** The weight and the fold of each child of the split `splitId`: of none, where it is no split. */
export function sharesOf(state: Layout, splitId: string): SplitShares {
  const node = find(state, splitId)?.node;
  const children =
    node?.type === 'split'
      ? node.children.map(({ id, collapsed }, i) => ({ id, size: weightOf(node, i), collapsed }))
      : [];
  return { splitId, children };
}

/**
 * Puts back the weight and the fold of each child of a split, and changes nothing else. A child that
 * has closed since stays closed. One that has left the split, as the split goes with its last
 * other child, gets back its fold alone. The whole window never folds.
 */
export function putSharesBack(state: Layout, { splitId, children }: SplitShares): Layout {
  const next = structuredClone(state);
  for (const { id, size, collapsed } of children) {
    const found = find(next, id);
    if (!found?.parent) {
      continue;
    }
    found.node.collapsed = collapsed;
    if (found.parent.id === splitId) {
      found.parent.sizes[found.index] = size;
    }
  }
  return next;
}

/**
 * Shows a panel as the person asks for it (`activate`). Where the window has too little room to
 * show its group at its least, it makes room. First the groups beside it that folded for want of
 * room fold for good, which shows nothing new. Then those it shares its split with fold to their
 * strips, from the end, until it shows. The group that the room keeps never folds for it, nor
 * does a split beside it.
 */
export function showRoom(state: Layout, panel: string, box: Rect, fit: Fit = {}): Layout {
  const next = activate(state, panel);
  const at = must(locate(next, panel));
  return at.kind === 'group' ? roomFor(next, at.holder.id, box, fit) : next;
}

/**
 * Shows a group, with each split round it, as a command to show a part of the window does. It
 * makes room for it as `showRoom` does.
 */
export function showGroupRoom(state: Layout, groupId: string, box: Rect, fit: Fit = {}): Layout {
  const next = structuredClone(state);
  unfoldAround(next, groupId);
  const shown = must(find(next, groupId)).node;
  return shown.type === 'group' && shown.active !== null ? roomFor(next, groupId, box, fit) : next;
}

/** Folds what shares a split with the node `id`, as `showRoom` says, until it shows. */
function roomFor(state: Layout, id: string, box: Rect, fit: Fit): Layout {
  let next = state;
  for (;;) {
    const rects = computeRects(next, box, fit);
    // Shown, it and every split round it are open: only room can fold it now.
    if (!rects.strips.some((strip) => strip.id === id)) {
      return next;
    }
    const parent = must(find(next, id)?.parent);
    const open = new Set(rects.groups.map((each) => each.id));
    const folded = new Set(rects.strips.filter((each) => each.squeezed).map((each) => each.id));
    const beside = parent.children.filter(
      (child) => child.type === 'group' && child.id !== id && child.id !== fit.room?.keep,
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
