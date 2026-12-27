/**
 * The glide of the view to a new place, by the frames of the window that shows the network. A move
 * that anything else makes of the view, such as a drag or a scroll, stops it at once, and so does a
 * press on the network. A hidden window draws no frame, so there the view goes to the end at once.
 */
import { useVueFlow } from '@vue-flow/core';
import type { ViewportTransform, XYPosition } from '@vue-flow/core';
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import { FAR_ZOOM } from './stage-layout.ts';

/** How long a glide takes, in milliseconds. */
export const GLIDE = 250;

/** How long the first frame of a glide counts for, in milliseconds. */
const FIRST_FRAME = 1000 / 60;

/**
 * The most that a frame counts for, in milliseconds. The boxes of a large network take longer than a
 * glide to swap between their titles and their forms, and the view then goes on from where it was.
 */
export const LONGEST_FRAME = 1000 / 30;

/**
 * One point of the network, as each layout of the stages has it. It goes straight across the screen
 * in a glide, also as the boxes swap between their forms and their titles.
 */
export interface Anchor {
  /** Where it is while the boxes show their forms. */
  near: XYPosition;
  /** Where it is while the boxes show only their titles. */
  far: XYPosition;
}

/** The anchor of a network of one layout, where each point goes straight across the screen. */
const CORNER: Anchor = { near: { x: 0, y: 0 }, far: { x: 0, y: 0 } };

/** The view of one editor, and its way to a new place. */
export interface Glide {
  /** The place that the view glides to, or the place where it is. */
  headed: ComputedRef<ViewportTransform>;
  /** Where the glide started and where it goes, or the place where the view stands. */
  ends: ComputedRef<ViewportTransform[]>;
  /** How many times the person asked the view to go somewhere. */
  asked: () => number;
  /** Goes to a place that the person asked for: at once where they ask for less motion. */
  to: (goal: ViewportTransform, anchor?: Anchor) => void;
  /** Goes to a place at once. */
  jump: (goal: ViewportTransform) => void;
  /** Changes the view at once, and with it both ends of the glide under way, which goes on. */
  shift: (change: (place: ViewportTransform) => ViewportTransform) => void;
  /** Stops where the view is. */
  stop: () => void;
}

/** The power that the way left goes by, so a glide is fast at first and slower to its end. */
const EASE = 3;
const eased = (share: number) => 1 - (1 - share) ** EASE;

/** The viewport at a share of the way between two, which takes the anchor straight across. */
function between(
  from: ViewportTransform,
  goal: ViewportTransform,
  anchor: Anchor,
  share: number,
): ViewportTransform {
  const mixed = (one: number, other: number) => one + (other - one) * share;
  const pointAt = (zoom: number) => (zoom < FAR_ZOOM ? anchor.far : anchor.near);
  const shown = ({ x, y, zoom }: ViewportTransform) => ({
    x: x + pointAt(zoom).x * zoom,
    y: y + pointAt(zoom).y * zoom,
  });
  const [start, end] = [shown(from), shown(goal)];
  const zoom = mixed(from.zoom, goal.zoom);
  const point = pointAt(zoom);
  return {
    x: mixed(start.x, end.x) - point.x * zoom,
    y: mixed(start.y, end.y) - point.y * zoom,
    zoom,
  };
}

/** Moves the view of the network that `pane` shows to a place, smoothly or at once. */
export function useGlide(pane: Readonly<Ref<HTMLElement | null>>): Glide {
  const { setViewport, viewport } = useVueFlow();
  /** The glide under way, and how it lets go of its window. */
  const way = shallowRef<{ from: ViewportTransform; goal: ViewportTransform; leave: () => void }>();
  let times = 0;
  /** Whether the glide itself moves the view now. */
  let moves = false;

  function put(place: ViewportTransform) {
    moves = true;
    void setViewport(place);
    moves = false;
  }

  function stop() {
    way.value?.leave();
    way.value = undefined;
  }
  watch(viewport, () => !moves && stop(), { flush: 'sync' });
  onBeforeUnmount(stop);

  function jump(place: ViewportTransform) {
    stop();
    put(place);
  }

  function to(place: ViewportTransform, anchor = CORNER) {
    times += 1;
    const page = pane.value!.ownerDocument.defaultView!;
    const { document } = page;
    const isHidden = () => document.visibilityState === 'hidden';
    if (isHidden() || page.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      jump(place);
      return;
    }
    stop();
    let ran = 0;
    let frame: number;
    let before: number | undefined;
    const step = (now: number) => {
      ran += Math.min(LONGEST_FRAME, before === undefined ? FIRST_FRAME : now - before);
      before = now;
      const { from, goal } = way.value!;
      if (ran >= GLIDE) {
        jump(goal);
        return;
      }
      put(between(from, goal, anchor, eased(ran / GLIDE)));
      frame = page.requestAnimationFrame(step);
    };
    frame = page.requestAnimationFrame(step);
    const hides = () => isHidden() && jump(way.value!.goal);
    document.addEventListener('visibilitychange', hides);
    way.value = {
      from: viewport.value,
      goal: place,
      leave() {
        page.cancelAnimationFrame(frame);
        document.removeEventListener('visibilitychange', hides);
      },
    };
  }

  function shift(change: (place: ViewportTransform) => ViewportTransform) {
    if (way.value !== undefined) {
      const { from, goal, leave } = way.value;
      way.value = { from: change(from), goal: change(goal), leave };
    }
    put(change(viewport.value));
  }

  return {
    headed: computed(() => way.value?.goal ?? viewport.value),
    ends: computed(() =>
      way.value === undefined ? [viewport.value] : [way.value.from, way.value.goal],
    ),
    asked: () => times,
    to,
    jump,
    shift,
    stop,
  };
}
