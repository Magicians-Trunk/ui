/**
 * The turn of a network of stages from left to right into top to bottom, and back, and the hold of a
 * stage as the others move.
 */
import { useVueFlow } from '@vue-flow/core';
import type { Rect, ViewportTransform } from '@vue-flow/core';
import type { Ref } from 'vue';
import { isSame } from '../jsonforms/row.ts';
import type { Glide } from './glide.ts';
import { shift } from './pane-gestures.ts';
import { anchorOfStage, lookOf, middleStage, stageOf } from './stage-anchors.ts';
import type { Layouts } from './stage-anchors.ts';
import { AXES } from './stage-layout.ts';
import type { NetworkDirection } from './types.ts';

/** The viewport at which one rectangle draws where the other drew, at the same zoom. */
const heldAt = (now: ViewportTransform, before: Rect, after: Rect): ViewportTransform => ({
  x: now.x + (before.x - after.x) * now.zoom,
  y: now.y + (before.y - after.y) * now.zoom,
  zoom: now.zoom,
});

/**
 * The viewports that the turn goes to.
 *
 * @public
 */
export interface TurnGoals {
  /** The viewport that shows the top of a stage. */
  stageTop: (stage: Rect) => ViewportTransform;
  /** The viewport that shows a box at a size to read. */
  boxTop: (box: Rect) => ViewportTransform;
  /** The viewport that shows every stage. */
  everyTop: () => ViewportTransform;
}

/**
 * The stage that a view keeps as the network turns, or as its stages move. That is the stage of the
 * box that the person went to last, while the view is still there, or else the one in the middle.
 */
function useKeptStage(
  rectsIn: (direction: NetworkDirection) => Layouts,
  layouts: Readonly<Ref<Layouts>>,
  glide: Glide,
) {
  const { dimensions } = useVueFlow();
  /** The box that the person went to last, and the view that it took them to. */
  let gone: { box: string; view: ViewportTransform } | undefined;
  const goneTo = (now: ViewportTransform) => (isSame(gone?.view, now) ? gone?.box : undefined);

  /** Does a move of the view that keeps the box that the person went to last. */
  function keepsGone(move: () => void) {
    const box = goneTo(glide.headed.value);
    move();
    gone = box === undefined ? undefined : { box, view: glide.headed.value };
  }

  /** The place in their order of the stage that a view keeps, of those that it showed. */
  function keptIn(
    now: ViewportTransform,
    shown: Layouts,
    way: NetworkDirection,
    box = goneTo(now),
  ) {
    const rects = shown[lookOf(now)];
    const place = stageOf(rects, box);
    return place === -1 ? middleStage(now, dimensions.value, rects.stages, way) : place;
  }

  /**
   * The stage that a view from before a turn keeps: its place in their order, and where it sat and
   * sits. None in a network of no stages.
   */
  function keptBefore(now: ViewportTransform, from: NetworkDirection) {
    const before = rectsIn(from);
    const place = keptIn(now, before, from);
    const look = lookOf(now);
    const { stages } = layouts.value[look];
    return place === -1
      ? undefined
      : { place, before: before[look].stages[place]!, after: stages[place]!, stages };
  }

  /** Remembers the box that the person went to, once the view goes there. */
  function went(box: string) {
    gone = { box, view: glide.headed.value };
  }

  return { goneTo, keepsGone, keptIn, keptBefore, went };
}

/**
 * Gives the view that leaves a box where it draws, or else its stage, as the stages move from
 * `shown` to `now`. The stage is `place` in the first and `next` in the second.
 */
function heldIn(shown: Layouts, now: Layouts, [place, next]: [number, number], box = '') {
  const [was, is] = [shown, now].map(({ near }) => near.boxes.get(box));
  return (at: ViewportTransform): ViewportTransform => {
    const look = lookOf(at);
    return look === 'near' && was !== undefined && is !== undefined
      ? heldAt(at, was, is)
      : heldAt(at, shown[look].stages[place]!, now[look].stages[next]!);
  };
}

/**
 * Keeps a stage in view as the network turns to run the other way, or as its stages move. The boxes
 * in a stage keep their places as the network turns. So the stage stays where it is, or its top or
 * the box that the person went to comes into view.
 */
export function useStageTurn(
  props: { direction: NetworkDirection },
  rectsIn: (direction: NetworkDirection) => Layouts,
  layouts: Readonly<Ref<Layouts>>,
  { stageTop, boxTop, everyTop }: TurnGoals,
  glide: Glide,
) {
  const { dimensions, viewport } = useVueFlow();
  const { goneTo, keepsGone, keptIn, keptBefore, went } = useKeptStage(rectsIn, layouts, glide);

  /** Every stage from their start, moved along by the least that shows this one. */
  function everyWith(stage: Rect): ViewportTransform {
    const { along, length } = AXES[props.direction];
    const every = everyTop();
    const start = every[along] + stage[along] * every.zoom;
    const end = start + stage[length] * every.zoom;
    const by = shift([start, end], [every[along], dimensions.value[length] - every[along]]);
    return { ...every, [along]: every[along] + by };
  }

  function turned(now: ViewportTransform, from: NetworkDirection): ViewportTransform {
    const kept = keptBefore(now, from);
    if (kept === undefined) {
      return now;
    }
    const { place, before, after, stages } = kept;
    if (lookOf(now) === 'far') {
      return everyWith(after);
    }
    const held = heldAt(now, before, after);
    if (middleStage(held, dimensions.value, stages, props.direction) === place) {
      return held;
    }
    const box = layouts.value.near.boxes.get(goneTo(now) ?? '');
    return box === undefined ? stageTop(after) : boxTop(box);
  }

  /**
   * Goes from where the stage that the view keeps is to `goal`, or to where that stays in view: with
   * a glide, or at once.
   */
  function turn(from: NetworkDirection, glides: boolean, goal = turned(glide.headed.value, from)) {
    const now = viewport.value;
    const kept = keptBefore(now, from);
    if (kept === undefined) {
      return;
    }
    keepsGone(() => {
      glide.jump(heldAt(now, kept.before, kept.after));
      if (glides) {
        glide.to(goal, anchorOfStage(kept.place, layouts.value));
      } else {
        glide.jump(goal);
      }
    });
  }

  /**
   * Leaves the stage that holds `box`, or else the one that the view keeps, where it draws, as the
   * stages move from where they were. The box that the person went to stays where it draws, also as one
   * above it in its stage changes its height. `way` is how the network ran there.
   */
  function hold(shown: Layouts, way: NetworkDirection, box?: string) {
    const now = glide.headed.value;
    const place = keptIn(now, shown, way, box);
    const next = layouts.value.near.ids.indexOf(shown.near.ids[place] ?? '');
    const own = box === undefined ? goneTo(now) : undefined;
    if (next !== -1) {
      keepsGone(() => glide.shift(heldIn(shown, layouts.value, [place, next], own)));
    }
  }

  return {
    /** The view that shows what a view showed while the network ran the other way. */
    turned,
    /** Goes on from the other way to a view, or to one that keeps the stage in view. */
    turn,
    /** Leaves the stage of a box, or the one in view, where it draws, as the stages move. */
    hold,
    /** Leaves the stage that holds a box where it draws, as the network turns. */
    holdBox: (from: NetworkDirection, box: string) => hold(rectsIn(from), from, box),
    /** Whether the view is still where the person went to a box. */
    isAtBox: () => goneTo(glide.headed.value) !== undefined,
    /** Remembers the box that the person went to, once the view goes there. */
    went,
  };
}
