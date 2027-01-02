/** The one thing that the person carries, and the view that moves along with it near its edge. */
import { storeToRefs, useVueFlow, useVueFlowStore } from '@xyflow/vue';
import type { Dimensions, Rect, Viewport, XYPosition } from '@xyflow/vue';
import { onBeforeUnmount } from 'vue';
import type { Ref } from 'vue';
import { remIn } from '../theme/rem.ts';
import { isSame } from '../jsonforms/row.ts';
import { EVERY_MARGIN } from './far-look.ts';
import type { Glide } from './glide.ts';

/** How near the edge the view starts to move, in rem. */
const EDGE_REACH = 3;

/** How fast the view moves at the edge itself, in rem a second. */
export const EDGE_SPEED = 50;

/** How far past a side's reach a point is, from 0 to 1: below 0 at the start, and over it at the end. */
function past(at: number, from: number, to: number, reach: number): number {
  const by = Math.max(0, from + reach - at) - Math.max(0, at - (to - reach));
  return Math.max(-1, Math.min(1, by / reach));
}

/** What the pointer carries: where the pointer is in the page, and what hears that the view moved. */
interface Carried {
  at: XYPosition;
  moved: () => void;
}

/** The one thing that the person carries in the editor: a box or a row of a list. */
export interface Carrying {
  /** Takes the one place and stops a glide, or gives false where the person carries something else. */
  start: () => boolean;
  /** Follows the pointer, and moves the view along while it is near the edge. */
  follow: (at: XYPosition, moved: () => void) => void;
  /** Lets go of what the person carried, and stops the view. */
  end: () => void;
}

/** The same over a network, whose view and layout can change while the person carries something. */
export interface NetworkCarrying extends Carrying {
  /** Whether the person carries something. */
  isBusy: () => boolean;
  /** Carries it to where the pointer is once more, as the network under it changed. */
  again: () => void;
}

/**
 * Where the start of the network goes on one axis, moved by so much. The view stops as the network's
 * end is at the margin of the pane. A view that is past that already stays there.
 */
function upToEnd(
  at: number,
  by: number,
  [start, end]: [number, number],
  margin: number,
  pane: number,
) {
  return by > 0
    ? Math.min(at + by, Math.max(at, margin - start))
    : Math.max(at + by, Math.min(at, pane - margin - end));
}

/** Where a view goes, moved by so much over a network that takes up `box`, in a pane with a margin. */
function movedBy(
  { x, y, zoom }: Viewport,
  by: XYPosition,
  { x: left, y: top, width, height }: Rect,
  pane: Dimensions,
  margin: number,
): Viewport {
  return {
    x: upToEnd(x, by.x, [left * zoom, (left + width) * zoom], margin, pane.width),
    y: upToEnd(y, by.y, [top * zoom, (top + height) * zoom], margin, pane.height),
    zoom,
  };
}

const isStill = ({ x, y }: XYPosition) => x === 0 && y === 0;

/**
 * Holds what the person carries, and moves the network under it near the edge of `pane`. `box` gives
 * the box that the network takes up.
 */
export function useCarrying(
  pane: Readonly<Ref<HTMLElement | null>>,
  glide: Glide,
  box: () => Rect,
): NetworkCarrying {
  const { viewport } = useVueFlow();
  const { dimensions } = storeToRefs(useVueFlowStore());
  let busy = false;
  let carried: Carried | undefined;
  /** Takes back the frame under way, from the window that it is of. */
  let takeBack: (() => void) | undefined;
  let before: number | undefined;

  const page = () => pane.value!.ownerDocument;

  /** Asks the window that shows the network for its next frame. */
  function next() {
    const view = page().defaultView!;
    const frame = view.requestAnimationFrame(step);
    takeBack = () => view.cancelAnimationFrame(frame);
  }

  /** Which way the view moves for where the pointer is, and how fast, as a share of the most. */
  function towards({ at }: Carried): XYPosition {
    const shown = pane.value!.getBoundingClientRect();
    const reach = EDGE_REACH * remIn(page());
    return {
      x: past(at.x, shown.left, shown.right, reach),
      y: past(at.y, shown.top, shown.bottom, reach),
    };
  }

  function step(now: number) {
    takeBack = undefined;
    const by = towards(carried!);
    if (isStill(by)) {
      return;
    }
    const far = EDGE_SPEED * remIn(page()) * ((now - (before ?? now)) / 1000);
    before = now;
    const goal = movedBy(
      viewport.value,
      { x: by.x * far, y: by.y * far },
      box(),
      dimensions.value,
      EVERY_MARGIN * remIn(page()),
    );
    // The first frame only starts the clock, so it moves nothing.
    if (far > 0 && isSame(goal, viewport.value)) {
      return;
    }
    glide.jump(goal);
    next();
    carried!.moved();
  }

  function end() {
    busy = false;
    carried = undefined;
    takeBack?.();
    takeBack = undefined;
  }
  onBeforeUnmount(end);

  function follow(at: XYPosition, moved: () => void) {
    carried = { at, moved };
    if (takeBack === undefined && !isStill(towards(carried))) {
      before = undefined;
      next();
    }
  }

  function start() {
    if (busy) {
      return false;
    }
    busy = true;
    glide.stop();
    return true;
  }

  return { start, follow, end, isBusy: () => busy, again: () => carried?.moved() };
}
