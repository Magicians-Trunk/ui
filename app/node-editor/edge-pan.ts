/** The one thing that the person carries, and the view that moves along with it near its edge. */
import { useVueFlow } from '@vue-flow/core';
import type { XYPosition } from '@vue-flow/core';
import { onBeforeUnmount } from 'vue';
import type { Ref } from 'vue';
import { remIn } from '../windowing/press.ts';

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
  /** Takes the one place, or gives false where the person carries something else. */
  start: () => boolean;
  /** Follows the pointer, and moves the view along while it is near the edge. */
  follow: (at: XYPosition, moved: () => void) => void;
  /** Lets go of what the person carried, and stops the view. */
  end: () => void;
}

const isStill = ({ x, y }: XYPosition) => x === 0 && y === 0;

/** Holds what the person carries, and moves the network under it near the edge of `pane`. */
export function useCarrying(pane: Readonly<Ref<HTMLElement | null>>): Carrying {
  const { setViewport, viewport } = useVueFlow();
  let busy = false;
  let carried: Carried | undefined;
  let frame: number | undefined;
  let before: number | undefined;

  /** Which way the view moves for where the pointer is, and how fast, as a share of the most. */
  function towards({ at }: Carried): XYPosition {
    const box = pane.value!.getBoundingClientRect();
    const reach = EDGE_REACH * remIn(document);
    return {
      x: past(at.x, box.left, box.right, reach),
      y: past(at.y, box.top, box.bottom, reach),
    };
  }

  function step(now: number) {
    frame = undefined;
    const by = towards(carried!);
    if (isStill(by)) {
      return;
    }
    const far = EDGE_SPEED * remIn(document) * ((now - (before ?? now)) / 1000);
    before = now;
    const { x, y, zoom } = viewport.value;
    void setViewport({ x: x + by.x * far, y: y + by.y * far, zoom });
    frame = requestAnimationFrame(step);
    carried!.moved();
  }

  function end() {
    busy = false;
    carried = undefined;
    if (frame !== undefined) {
      cancelAnimationFrame(frame);
      frame = undefined;
    }
  }
  onBeforeUnmount(end);

  function follow(at: XYPosition, moved: () => void) {
    carried = { at, moved };
    if (frame === undefined && !isStill(towards(carried))) {
      before = undefined;
      frame = requestAnimationFrame(step);
    }
  }

  function start() {
    if (busy) {
      return false;
    }
    busy = true;
    return true;
  }

  return { start, follow, end };
}
