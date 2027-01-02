import { groupsOf, locate, movePanel } from './layout.ts';
import type { DropTarget, Edge, Layout, Rect } from './layout.ts';
import { computeRects } from './layout-rects.ts';
import type { Fit, Rects } from './layout-rects.ts';
import { dropTargetAt } from './layout-drag.ts';
import { resizeDrawer } from './layout-resize.ts';
import { poppedOf } from './layout-popped.ts';
import type { DropHit, DropRules } from './layout-drag.ts';
import { movePanels, splitsItself } from './layout-several.ts';
import { resizeSplit } from './resize-split.ts';
import { afterLeaving } from './split-window.ts';

/** What a drop outside every window says it does, where the app gives the carried a window. */
export const LEAVES = 'Opens in a window of its own';
/** What it says where a copy goes there. */
export const COPY_LEAVES = 'Opens a copy in a window of its own';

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
  /** Tells the frame which panels' tabs a drag carries. */
  carrying: (panels: readonly string[]) => void;
  /** What the frame draws the layout by besides its box and bars: its rem, and its room. */
  fit?: () => Omit<Fit, 'bars'>;
  /**
   * The rects with each group's tabs where the page draws them now, as `drawnTabs` gives them in
   * the page. A drop on a scrolled tab bar then lands where the person sees it land. With nothing
   * said, the tabs are where the layout puts them.
   */
  drawn?: (rects: Rects) => Rects;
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

/** What a drag carries, by the name of its one tab or the count of several. */
export const carriedName = (panels: readonly string[], title: (panel: string) => string) =>
  panels.length === 1 ? title(panels[0]!) : `${panels.length} tabs`;

/**
 * The name of a group beside what a drag carries, by its `title`. A group that shows the same thing
 * goes by its place, so that the words never name a tab against itself.
 */
export const besideCarried = (name: string, title: string, own: boolean) =>
  name !== title ? name : own ? 'its own group' : 'the other group';

/** What a release will do, in the words the overlay shows. One that `copies` leaves the tab. */
export function describeDrop(
  hit: DropHit | undefined,
  name: (groupId: string) => string,
  copies = false,
): string {
  if (!hit) {
    return 'Stays where it was';
  }
  const { target } = hit;
  const sits = copies ? 'A copy sits' : 'Sits';
  if (target.kind === 'drawer') {
    return `Opens in the ${drawerName[target.edge]} drawer`;
  }
  if (target.kind === 'tab') {
    return `${copies ? 'A copy joins' : 'Joins'} ${name(target.groupId)} as a tab`;
  }
  if (target.kind === 'split') {
    return `${sits} ${onSide[target.side]} ${name(target.groupId)}`;
  }
  return `${sits} along the ${target.side} of the window`;
}

/** The name of a group: that of the panel that shows in it, once those `carried` have left. */
function groupName(state: Layout, carried: readonly string[], title: (panel: string) => string) {
  const { root } = carried.reduce(afterLeaving, state);
  return (groupId: string) => {
    const group = groupsOf(root).find(({ id }) => id === groupId);
    return group?.active ? title(group.active) : 'this panel';
  };
}

/**
 * Where `panel` would land in the host's layout of now, from the window or from a window of its
 * own: nowhere once it has closed.
 */
function dropNow(host: DragHost, panel: string, all: readonly string[], x: number, y: number) {
  const state = host.layout();
  const laid = computeRects(state, host.box(), fitOf(host));
  const rects = host.drawn?.(laid) ?? laid;
  const left = all.filter((each) => locate(state, each) ?? poppedOf(state, each));
  const hit = left.includes(panel)
    ? dropTargetAt(state, rects, panel, x, y, host.rules?.(panel))
    : undefined;
  return { state, left, hit: hit && splitsItself(state, left, hit.target) ? undefined : hit };
}

/**
 * Carries a panel, or several with it: the overlay says where they would land, and a release lands
 * them there.
 */
function carryPanel(host: DragHost) {
  let carried: string | undefined;
  /** Every panel that the drag carries, the pressed one among them. */
  let all: readonly string[] = [];

  function move(x: number, y: number): void {
    if (carried === undefined) {
      return;
    }
    const { state, left, hit } = dropNow(host, carried, all, x, y);
    host.draw({
      rect: hit?.rect,
      marker: hit?.marker,
      says: describeDrop(hit, groupName(state, left, host.title)),
      pointer: { x, y },
      title: carriedName(all, host.title),
    });
  }

  function finish(): void {
    carried = undefined;
    host.overlay(false);
    host.carrying([]);
  }

  return {
    /** Picks up a panel at a point, with those chosen with it, and shows where it would land. */
    start(panel: string, x: number, y: number, together: readonly string[] = [panel]): void {
      carried = panel;
      all = together;
      host.carrying(together);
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
      const { state, left, hit } = dropNow(host, panel, all, x, y);
      if (hit) {
        host.commit(movePanels(state, left, hit.target, panel, host.land ?? movePanel));
      }
    },
    /** Lets go of nothing: the panel stays where it was. */
    cancel: finish,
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
    drawerEnd(cancelled: boolean): void {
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
  const { layout, box, commit } = host;
  const split = resizeSplit({ layout, box, commit, fit: () => fitOf(host) });
  return {
    ...carryPanel(host),
    /** Starts a drag of the sash `index` of the split `splitId`. */
    resizeStart: split.start,
    /** Drags the sash `delta` pixels from where the drag started. */
    resizeMove: split.move,
    /** Ends the drag of the sash. A cancelled one puts back the split's weights and folds. */
    resizeEnd: split.end,
    /** Moves a sash by `delta` pixels, as its keys do. */
    resizeBy: split.by,
    /** Gives the two parts beside a sash the same room. */
    resizeEven: split.even,
    ...dragDrawer(host),
  };
}
