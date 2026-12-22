import { locate, movePanel } from './layout.ts';
import type { DropTarget, Edge, Layout, Rect } from './layout.ts';
import { computeRects } from './layout-rects.ts';
import type { Fit, Rects } from './layout-rects.ts';
import { dropTargetAt, dragEdge, resizeDrawer, resizeEdge } from './layout-drag.ts';
import { poppedOf } from './layout-popped.ts';
import type { DropHit, DropRules } from './layout-drag.ts';

/** What a drop outside every window says it does, where the app gives the carried a window. */
export const LEAVES = 'Opens in a window of its own';

/** What the overlay draws during a drag. */
export interface DropPicture {
  rect: Rect | undefined;
  marker: Rect | undefined;
  /** What a release here will do, in words. */
  says: string;
  pointer: { x: number; y: number };
  title: string;
  /**
   * Another window of the app's under the pointer, by its name, and the pointer on the screen:
   * the words show there, not here.
   */
  away?: { window: string; screenX: number; screenY: number };
}

/** What the drag needs from the shell. */
export interface DragHost {
  /** The layout of now. */
  layout: () => Layout;
  /** The box the panels fill. */
  box: () => Rect;
  /** The ids of the groups whose tab bars show. */
  bars: () => ReadonlySet<string>;
  /** Takes the new layout and shows it. */
  commit: (next: Layout) => void;
  /** Shows or hides the overlay that draws the drop. */
  overlay: (on: boolean) => void;
  /** Draws where the drop will land. */
  draw: (picture: DropPicture) => void;
  /** A panel's name, to say what a drop will do. */
  title: (panel: string) => string;
  /** Tells the frame which panel's tab a drag carries. */
  carrying: (panel: string | undefined) => void;
  /** What the frame draws the layout by besides its box and bars: its rem, and its room. */
  fit?: () => Omit<Fit, 'bars'>;
  /** Where a carried panel may land, if not everywhere. */
  rules?: (panel: string) => DropRules;
  /**
   * The layout a drop makes, of a panel in the window or in a window of its own. With nothing
   * said, it moves the panel there.
   */
  land?: (layout: Layout, panel: string, target: DropTarget) => Layout;
}

/** Everything the host draws its layout by. */
const fitOf = (host: DragHost): Fit => ({ ...host.fit?.(), bars: host.bars() });

const onSide = { left: 'on the left of', right: 'on the right of', top: 'above', bottom: 'below' };
const drawerName = { left: 'left', right: 'right', bottom: 'bottom' };

/** What a release will do, in the words the overlay shows. */
export function describeDrop(hit: DropHit | undefined, name: (groupId: string) => string): string {
  if (!hit) {
    return 'Stays where it was';
  }
  const { target } = hit;
  if (target.kind === 'drawer') {
    return `Opens in the ${drawerName[target.edge]} drawer`;
  }
  if (target.kind === 'tab') {
    return `Joins ${name(target.groupId)} as a tab`;
  }
  if (target.kind === 'split') {
    return `Sits ${onSide[target.side]} ${name(target.groupId)}`;
  }
  return `Sits along the ${target.side} of the window`;
}

/** The name of a group: its active panel's, as the rects say. */
function groupName(rects: Rects, title: (panel: string) => string) {
  return (groupId: string) => {
    const group = rects.groups.find(({ id }) => id === groupId);
    return group?.active ? title(group.active) : 'this panel';
  };
}

/**
 * Where `panel` would land in the host's layout of now, from the window or from a window of its
 * own: nowhere once it has closed.
 */
function dropNow(host: DragHost, panel: string, x: number, y: number) {
  const state = host.layout();
  const rects = computeRects(state, host.box(), fitOf(host));
  const here = locate(state, panel) !== undefined || poppedOf(state, panel) !== undefined;
  const hit = here ? dropTargetAt(state, rects, panel, x, y, host.rules?.(panel)) : undefined;
  return { state, rects, hit };
}

/** Carries a panel: the overlay says where it would land, and a release lands it there. */
function carryPanel(host: DragHost) {
  let carried: string | undefined;

  function move(x: number, y: number): void {
    if (carried === undefined) {
      return;
    }
    const { rects, hit } = dropNow(host, carried, x, y);
    host.draw({
      rect: hit?.rect,
      marker: hit?.marker,
      says: describeDrop(hit, groupName(rects, host.title)),
      pointer: { x, y },
      title: host.title(carried),
    });
  }

  function finish(): void {
    carried = undefined;
    host.overlay(false);
    host.carrying(undefined);
  }

  return {
    /** Picks up a panel at a point, and shows where it would land. */
    start(panel: string, x: number, y: number): void {
      carried = panel;
      host.carrying(panel);
      host.overlay(true);
      move(x, y);
    },
    /** Shows where the carried panel would land at a point. */
    move,
    /** Lets go: the panel lands where the overlay said, or stays. */
    end(x: number, y: number): void {
      const panel = carried;
      finish();
      if (panel === undefined) {
        return;
      }
      const { state, hit } = dropNow(host, panel, x, y);
      if (hit) {
        host.commit((host.land ?? movePanel)(state, panel, hit.target));
      }
    },
    /** Lets go of nothing: the panel stays where it was. */
    cancel: finish,
  };
}

/**
 * Resizes a split. It works from one state, so nothing drifts, until the layout changes. Then it
 * carries on from the new one.
 */
function resizeSplit(host: DragHost) {
  let resizing:
    | { splitId: string; index: number; from: Layout; shown: Layout; base: number; last: number }
    | undefined;

  return {
    /** Starts a resize at the sash `index` of the split `splitId`. */
    resizeStart(splitId: string, index: number): void {
      const from = host.layout();
      resizing = { splitId, index, from, shown: from, base: 0, last: 0 };
    },
    /**
     * Moves the sash `delta` pixels from where the resize started. One that the pointer `dragged`
     * also opens a folded panel beside it.
     */
    resizeMove(delta: number, dragged = false): void {
      if (!resizing) {
        return;
      }
      const now = host.layout();
      if (now !== resizing.shown) {
        resizing.from = now;
        resizing.base = resizing.last;
      }
      const { from, splitId, index, base } = resizing;
      resizing.last = delta;
      const moveEdge = dragged ? dragEdge : resizeEdge;
      resizing.shown = moveEdge(from, splitId, index, delta - base, host.box(), fitOf(host));
      host.commit(resizing.shown);
    },
    /** Ends the resize. A cancelled one puts back the layout from its start. */
    resizeEnd(cancelled = false): void {
      if (cancelled && resizing) {
        host.commit(resizing.from);
      }
      resizing = undefined;
    },
  };
}

/** Resizes a drawer from its edge, and keeps its size in rem. */
function dragDrawer(host: DragHost) {
  let drawer: { edge: Edge; size: number; rem: number; kept: number } | undefined;

  return {
    /** Starts a resize of the drawer at `edge`, from the size it shows. */
    drawerStart(edge: Edge): void {
      const state = host.layout();
      const rects = computeRects(state, host.box(), fitOf(host));
      const shown = rects.drawers[edge]?.rect;
      if (!shown) {
        return;
      }
      drawer = {
        edge,
        size: edge === 'bottom' ? shown.h : shown.w,
        rem: rects.rem,
        kept: state.drawers[edge].size,
      };
    },
    /** Moves the drawer's edge `delta` pixels, and keeps its size in rem. */
    drawerMove(delta: number): void {
      if (!drawer) {
        return;
      }
      const size = (drawer.size + delta) / drawer.rem;
      host.commit(resizeDrawer(host.layout(), drawer.edge, size));
    },
    /** Ends the resize of the drawer. A cancelled one puts back the size from its start. */
    drawerEnd(cancelled = false): void {
      if (cancelled && drawer) {
        host.commit(resizeDrawer(host.layout(), drawer.edge, drawer.kept));
      }
      drawer = undefined;
    },
  };
}

/**
 * Drags and resizes, which the main process owns: the frame only reports the pointer. The layout
 * can change in the middle of a gesture, as a page opens or closes panels on a timer. So the drag
 * commits nothing from an older copy of it.
 */
export function createDrag(host: DragHost) {
  return { ...carryPanel(host), ...resizeSplit(host), ...dragDrawer(host) };
}
