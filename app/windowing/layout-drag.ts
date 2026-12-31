import { edges, find } from './layout.ts';
import type { DropTarget, Edge, Layout, Rect, Side } from './layout.ts';
import { drawerRect } from './layout-drawer-rects.ts';
import type { GroupRects, Rects } from './layout-rects.ts';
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

/**
 * The tabs among which a point of a tab bar lies: the pinned ones, or the others, which can be
 * scrolled under those.
 */
function tabsAt({ tabs, pins, strip }: GroupRects, x: number, y: number, row: number) {
  const pinned = tabs.slice(0, pins.count);
  const end = pinned.at(-1)?.rect;
  const among = pins.ownRow
    ? y < strip.y + row
    : end !== undefined && (x < end.x + end.w || pins.count === tabs.length);
  return among
    ? { among, tabs: pinned, first: 0 }
    : { among, tabs: tabs.slice(pins.count), first: pins.count };
}

/** A drop among a group's tabs. In a bar with two rows, the row says whether it pins the tab. */
function tabHit(
  group: GroupRects,
  x: number,
  y: number,
  { markerWidth, markerInset, row }: Metrics,
): DropHit {
  const { among, tabs, first } = tabsAt(group, x, y, row);
  const place = tabs.filter((tab) => x >= tab.rect.x + tab.rect.w / 2).length;
  const last = tabs.at(-1)?.rect;
  const at = tabs[place]?.rect.x ?? (last ? last.x + last.w : group.strip.x);
  return {
    target: {
      kind: 'tab',
      groupId: group.id,
      index: first + place,
      ...(group.pins.ownRow && { pinned: among }),
    },
    rect: group.body,
    marker: {
      x: at - markerWidth / 2,
      y: (last?.y ?? group.strip.y) + markerInset,
      w: markerWidth,
      h: row - 2 * markerInset,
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
    return tabHit(tabs, x, y, rects.sizes);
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
