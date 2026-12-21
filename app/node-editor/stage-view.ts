/**
 * The view of a network of stages: the viewports that show every stage or the top of one, the
 * stage in the middle of the view, and a zoom that keeps the point under the pointer still.
 */
import { getTransformForBounds, useVueFlow } from '@vue-flow/core';
import type { Dimensions, Rect, ViewportTransform, XYPosition } from '@vue-flow/core';
import { computed, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import type { LaidOutNetwork } from './expand.ts';
import { ZOOM_STEP, pinchedZoom, zoomedAt } from './network.ts';
import { FAR_ZOOM, rectsOf } from './stage-layout.ts';
import type { StageRects } from './stage-layout.ts';

/** How far the network zooms. */
export interface ZoomRange {
  /** The least zoom. */
  min: number;
  /** The most zoom. */
  max: number;
}

/** The margin around every stage, as a share of the pane. */
const EVERY_MARGIN = 0.04;

/** The least zoom at which one stage shows, a little above the one that hides the boxes' forms. */
const STAGE_ZOOM = FAR_ZOOM + 0.1;

/** The margins that the top of a stage keeps from the pane's edges, in rem. */
const STAGE_MARGIN = { x: 2, y: 1 };

/** How far below the zoom that shows the forms the titles show, where every stage has room for more. */
const BELOW_FAR = 0.001;

/** How much less a wheel with Command held zooms than a pinch, whose steps are much smaller. */
const SCROLL_SHARE = 0.1;

/**
 * The viewport that shows every stage: at a size to read where the pane is large enough for it,
 * and zoomed out to the titles where it isn't.
 */
export function everyStage(
  pane: Dimensions,
  boxes: { near: Rect; far: Rect },
  range: ZoomRange,
): ViewportTransform {
  const fitted = (box: Rect, most: number) =>
    getTransformForBounds(box, pane.width, pane.height, range.min, most, EVERY_MARGIN);
  const near = fitted(boxes.near, Math.min(1, range.max));
  return near.zoom >= FAR_ZOOM ? near : fitted(boxes.far, FAR_ZOOM - BELOW_FAR);
}

/**
 * The viewport that shows the top of one stage, or of one box, at a size to read: in the middle of the pane where
 * the pane holds its width, and from its left edge where it doesn't.
 */
export function topOf(
  pane: Dimensions,
  shown: Rect,
  range: ZoomRange,
  rem: number,
): ViewportTransform {
  const margin = STAGE_MARGIN.x * rem;
  const zoom = Math.min(
    1,
    range.max,
    Math.max(STAGE_ZOOM, (pane.width - 2 * margin) / shown.width),
  );
  const left = Math.max(margin, (pane.width - shown.width * zoom) / 2);
  return { x: left - shown.x * zoom, y: STAGE_MARGIN.y * rem - shown.y * zoom, zoom };
}

/** The place in the row of the stage in the middle of the view, or -1 while every stage shows. */
export function stageInView(viewport: ViewportTransform, pane: Dimensions, stages: Rect[]): number {
  const [first, last] = [stages.at(0), stages.at(-1)];
  if (first === undefined || last === undefined) {
    return -1;
  }
  const { x, zoom } = viewport;
  if (first.x * zoom + x >= 0 && (last.x + last.width) * zoom + x <= pane.width) {
    return -1;
  }
  const middle = (pane.width / 2 - x) / zoom;
  const away = stages.map((each) => Math.max(each.x - middle, middle - each.x - each.width, 0));
  return away.indexOf(Math.min(...away));
}

/** Where `at` goes as the stretch around it moves: along with it inside, and beside it outside. */
function along(at: number, from: [number, number], to: [number, number]): number {
  if (at <= from[0]) {
    return to[0] + at - from[0];
  }
  if (at >= from[1]) {
    return to[1] + at - from[1];
  }
  return to[0] + ((at - from[0]) / (from[1] - from[0])) * (to[1] - to[0]);
}

/**
 * Where a point of one layout sits in the other, by the box nearest to it. So what is under the
 * pointer stays there as the boxes swap between their forms and their titles.
 */
export function carried(point: XYPosition, from: StageRects, to: StageRects): XYPosition {
  let nearest: { away: number; at: XYPosition } | undefined;
  for (const [id, box] of from.boxes) {
    const there = to.boxes.get(id)!;
    const away = Math.hypot(
      Math.max(box.x - point.x, 0, point.x - box.x - box.width),
      Math.max(box.y - point.y, 0, point.y - box.y - box.height),
    );
    if (nearest === undefined || away < nearest.away) {
      const at = {
        x: along(point.x, [box.x, box.x + box.width], [there.x, there.x + there.width]),
        y: along(point.y, [box.y, box.y + box.height], [there.y, there.y + there.height]),
      };
      nearest = { away, at };
    }
  }
  return nearest?.at ?? point;
}

/**
 * The viewport at another zoom that keeps what is at `point`, in the pane's pixels, still. Where
 * the boxes swap between their forms and their titles, the point goes along with the nearest box.
 */
function zoomedStages(
  now: ViewportTransform,
  point: XYPosition,
  zoom: number,
  { near, far }: { near: StageRects; far: StageRects },
): ViewportTransform {
  const wasFar = now.zoom < FAR_ZOOM;
  if (wasFar === zoom < FAR_ZOOM) {
    return zoomedAt(now, point, zoom);
  }
  const under = { x: (point.x - now.x) / now.zoom, y: (point.y - now.y) / now.zoom };
  const there = wasFar ? carried(under, far, near) : carried(under, near, far);
  return { x: point.x - there.x * zoom, y: point.y - there.y * zoom, zoom };
}

/** Whether the boxes show only their titles, at the zoom that the view has. */
export function useFar(props: { stages: boolean }): ComputedRef<boolean> {
  const { viewport } = useVueFlow();
  return computed(() => props.stages && viewport.value.zoom < FAR_ZOOM);
}

/** What the view of the stages reads of the editor. */
export interface StagesDrawn {
  /** The network with its stages, from near and from far. */
  staged: { near: Readonly<Ref<LaidOutNetwork>>; far: Readonly<Ref<LaidOutNetwork>> };
  /** The size of each box, by its id, once it has measured itself. */
  heads: Readonly<Ref<Record<string, Dimensions>>>;
  /** How many pixels a rem is. */
  rem: Readonly<Ref<number>>;
}

/** Whether there are stages, and every box in them has measured itself. */
const isMeasured = ({ stages, boxes }: StageRects, heads: Record<string, Dimensions>) =>
  stages.length > 0 && [...boxes.keys()].every((id) => heads[id] !== undefined);

/** Puts the focus on a stage's name, and leaves the view where it is. */
function focusName(pane: HTMLElement, stage: string) {
  Array.from(pane.querySelectorAll('[data-frame]'))
    .find((frame) => frame.getAttribute('data-frame') === stage)!
    .querySelector<HTMLElement>('[data-stage-name]')!
    .focus({ preventScroll: true });
}

/** The zoom of a network of stages, which keeps a point of the view still. */
function useStageZoom(
  range: () => ZoomRange,
  { near, far }: { near: Readonly<Ref<StageRects>>; far: Readonly<Ref<StageRects>> },
) {
  const { dimensions, setViewport, viewport } = useVueFlow();

  /** Zooms, and keeps what is at `point`, in the pane's pixels, still. */
  function zoomAbout(point: XYPosition, zoom: number) {
    void setViewport(
      zoomedStages(viewport.value, point, zoom, { near: near.value, far: far.value }),
    );
  }

  /** Zooms by a wheel with Ctrl held, as a pinch arrives, or with Command held. */
  function zoomByWheel(event: WheelEvent, point: XYPosition) {
    const deltaY = event.ctrlKey ? event.deltaY : event.deltaY * SCROLL_SHARE;
    zoomAbout(
      point,
      pinchedZoom(viewport.value.zoom, { deltaY, deltaMode: event.deltaMode }, range()),
    );
  }

  /** Zooms in, or out, by one press of its button, about the middle of the view. */
  function zoomByButton(closer: boolean) {
    const { width, height } = dimensions.value;
    const zoom = viewport.value.zoom * (closer ? ZOOM_STEP : 1 / ZOOM_STEP);
    zoomAbout({ x: width / 2, y: height / 2 }, Math.min(range().max, Math.max(range().min, zoom)));
  }

  return { zoomByWheel, zoomByButton };
}

/** Moves the view of a network of stages, and says which stage is in the middle of it. */
export function useStageView(
  props: { stages: boolean; minZoom: number; maxZoom: number },
  { staged, heads, rem }: StagesDrawn,
  pane: Readonly<Ref<HTMLElement | null>>,
) {
  const { dimensions, setViewport, viewport } = useVueFlow();
  const near = computed(() => rectsOf(staged.near.value.nodes));
  const far = computed(() => rectsOf(staged.far.value.nodes));
  const range = () => ({ min: props.minZoom, max: props.maxZoom });
  const at = computed(() =>
    stageInView(
      viewport.value,
      dimensions.value,
      (viewport.value.zoom < FAR_ZOOM ? far : near).value.stages,
    ),
  );

  /** Shows every stage. */
  function showEvery() {
    const boxes = { near: staged.near.value.box, far: staged.far.value.box };
    void setViewport(everyStage(dimensions.value, boxes, range()));
  }

  /** Shows the top of the stage at this place in the row. */
  function showTop(place: number) {
    const stage = near.value.stages[place]!;
    void setViewport(topOf(dimensions.value, stage, range(), rem.value));
  }

  /** Shows a box at a size to read, with its top in view. */
  function showBox(box: string) {
    const rect = near.value.boxes.get(box)!;
    void setViewport(topOf(dimensions.value, rect, range(), rem.value));
  }

  /** Goes to the top of a stage, and with `focus` puts the focus on its name. */
  function goTo(stage: string, focus: boolean) {
    const row = staged.near.value.nodes.filter(({ data }) => data!.staged!.stage === true);
    showTop(row.findIndex(({ id }) => id === stage));
    if (focus) {
      focusName(pane.value!, stage);
    }
  }

  const { zoomByWheel, zoomByButton } = useStageZoom(range, { near, far });

  // The frames have no height to read at before their boxes have measured themselves.
  watch(() => props.stages && isMeasured(near.value, heads.value), showEvery, {
    flush: 'post',
    once: true,
  });

  return {
    /** The place in the row of the stage in the middle of the view, or -1 while every stage shows. */
    at,
    /** Shows every stage. */
    showEvery,
    /** Shows the top of the stage at this place in the row. */
    showTop,
    /** Shows a box at a size to read, with its top in view. */
    showBox,
    /** Goes to the top of a stage, and with `focus` puts the focus on its name. */
    goTo,
    /** Zooms by a wheel with Ctrl held, as a pinch arrives, or with Command held. */
    zoomByWheel,
    /** Zooms in, or out, by one press of its button, about the middle of the view. */
    zoomByButton,
  };
}
