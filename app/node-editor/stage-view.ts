/**
 * The view of a network of stages: the viewports that show every stage or the top of one, the
 * stage in the middle of the view, and a zoom that keeps the point under the pointer still.
 */
import { storeToRefs, useVueFlow, useVueFlowStore } from '@xyflow/vue';
import type { Dimensions, Rect, Viewport, XYPosition } from '@xyflow/vue';
import { computed } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import type { LaidOutNetwork } from './expand.ts';
import { EVERY_MARGIN, EVERY_ZOOM } from './far-look.ts';
import type { Anchor, Glide } from './glide.ts';
import type { NetworkDirection, ZoomEnd } from './types.ts';
import { ZOOM_STEP, pinchedZoom, zoomedAt } from './network.ts';
import { useBoxView } from './box-view.ts';
import type { InUse } from './box-view.ts';
import { anchorOf, anchorOfStage, middleStage } from './stage-anchors.ts';
import type { Layouts } from './stage-anchors.ts';
import { FAR_ZOOM, rectsOf } from './stage-layout.ts';
import type { StageRects } from './stage-layout.ts';
import { useStageTurn } from './stage-turn.ts';

/** How far the network zooms. */
export interface ZoomRange {
  /** The least zoom. */
  min: number;
  /** The most zoom. */
  max: number;
}

/** The least zoom at which one stage shows, where the forms' small text is still 0.75rem high. */
const STAGE_ZOOM = 0.86;

/** The margins that the top of a stage keeps from the pane's edges, in rem. */
const STAGE_MARGIN = { x: 2, y: 1 };

/** How much less a wheel with Command held zooms than a pinch, whose steps are much smaller. */
const SCROLL_SHARE = 0.1;

/**
 * The viewport that shows every stage, zoomed out to the titles, from the top and the left edge of the
 * pane. The layout is as wide as the pane, so only its height can go past it, where the pane is wide
 * enough for titles of a size to read.
 */
export const everyStage = (rem: number): Viewport => ({
  x: EVERY_MARGIN * rem,
  y: EVERY_MARGIN * rem,
  zoom: EVERY_ZOOM,
});

/**
 * The viewport that shows the top of one stage, or of one box, at a size to read: in the middle of the pane where
 * the pane holds its width, and from its left edge where it doesn't. A stage of a network that runs
 * from top to bottom stands in the middle of the height too, where the pane holds it. So the stage
 * that the person goes to is the one in the middle of the view, however short it is.
 */
export function topOf(
  pane: Dimensions,
  shown: Rect,
  range: ZoomRange,
  rem: number,
  direction: NetworkDirection = 'right',
): Viewport {
  const margin = STAGE_MARGIN.x * rem;
  const zoom = Math.min(
    1,
    range.max,
    Math.max(STAGE_ZOOM, (pane.width - 2 * margin) / shown.width),
  );
  const left = Math.max(margin, (pane.width - shown.width * zoom) / 2);
  const highest = STAGE_MARGIN.y * rem;
  const top =
    direction === 'down' ? Math.max(highest, (pane.height - shown.height * zoom) / 2) : highest;
  return { x: left - shown.x * zoom, y: top - shown.y * zoom, zoom };
}

/**
 * The viewport that shows one whole box: as `topOf` shows it where all of it fits, and else zoomed
 * out until it does. Below the zoom that shows only titles, the box would show none of its settings,
 * so one too large for that shows its top, at a size to read.
 */
export function wholeOf(
  pane: Dimensions,
  box: Rect,
  range: ZoomRange,
  rem: number,
  direction: NetworkDirection = 'right',
): Viewport {
  const top = topOf(pane, box, range, rem, direction);
  const margin = { x: STAGE_MARGIN.x * rem, y: STAGE_MARGIN.y * rem };
  const zoom = Math.min(
    (pane.width - 2 * margin.x) / box.width,
    (pane.height - 2 * margin.y) / box.height,
  );
  if (zoom >= top.zoom || zoom < FAR_ZOOM) {
    return top;
  }
  return {
    x: (pane.width - box.width * zoom) / 2 - box.x * zoom,
    y: (pane.height - box.height * zoom) / 2 - box.y * zoom,
    zoom,
  };
}

/** How far a stage can be past the pane's edge, in pixels, and still show whole. */
const EDGE = 1;

/** Why the network zooms out no further, or none while a zoom out would show more of it. */
function zoomEndOf(
  { x, y, zoom }: Viewport,
  pane: Dimensions,
  stages: Rect[],
  rem: number,
): ZoomEnd | undefined {
  if (zoom > EVERY_ZOOM) {
    return undefined;
  }
  const isInView = (stage: Rect) => {
    const left = x + stage.x * zoom;
    const top = y + stage.y * zoom;
    const right = left + stage.width * zoom;
    return left >= -EDGE && right <= pane.width + EDGE && top >= -EDGE && top < pane.height;
  };
  if (stages.every(isInView)) {
    return 'whole';
  }
  const every = everyStage(rem);
  const isThere = Math.abs(x - every.x) <= EDGE && Math.abs(y - every.y) <= EDGE;
  return isThere ? 'least' : undefined;
}

/** The place in their order of the stage in the middle of the view, or -1 while the titles alone show. */
export const stageInView = (
  viewport: Viewport,
  pane: Dimensions,
  stages: Rect[],
  direction: NetworkDirection = 'right',
): number => (viewport.zoom < FAR_ZOOM ? -1 : middleStage(viewport, pane, stages, direction));

/** Where `at` goes as the stretch around it moves: along with it inside, and beside it outside. */
function stretched(at: number, from: [number, number], to: [number, number]): number {
  if (at <= from[0]) {
    return to[0] + at - from[0];
  }
  if (at >= from[1]) {
    return to[1] + at - from[1];
  }
  return to[0] + ((at - from[0]) / (from[1] - from[0])) * (to[1] - to[0]);
}

/** The box nearest to a point of a layout, or none where there is no box. */
function nearestTo(point: XYPosition, { boxes }: StageRects): string | undefined {
  let nearest: { away: number; id: string } | undefined;
  for (const [id, box] of boxes) {
    const away = Math.hypot(
      Math.max(box.x - point.x, 0, point.x - box.x - box.width),
      Math.max(box.y - point.y, 0, point.y - box.y - box.height),
    );
    if (nearest === undefined || away < nearest.away) {
      nearest = { away, id };
    }
  }
  return nearest?.id;
}

/**
 * Where a point of one layout sits in the other, by the box nearest to it. So what is under the
 * pointer stays there as the boxes swap between their forms and their titles.
 */
export function carried(point: XYPosition, from: StageRects, to: StageRects): XYPosition {
  const nearest = nearestTo(point, from);
  if (nearest === undefined) {
    return point;
  }
  const box = from.boxes.get(nearest)!;
  const there = to.boxes.get(nearest)!;
  return {
    x: stretched(point.x, [box.x, box.x + box.width], [there.x, there.x + there.width]),
    y: stretched(point.y, [box.y, box.y + box.height], [there.y, there.y + there.height]),
  };
}

/** What a viewport shows at `point`, which is in the pane's pixels. */
const shownAt = ({ x, y, zoom }: Viewport, point: XYPosition): XYPosition => ({
  x: (point.x - x) / zoom,
  y: (point.y - y) / zoom,
});

/** What is at `point`, in the pane's pixels, in both layouts. */
function anchorAt(now: Viewport, point: XYPosition, { near, far }: Layouts): Anchor {
  const under = shownAt(now, point);
  return now.zoom < FAR_ZOOM
    ? { near: carried(under, far, near), far: under }
    : { near: under, far: carried(under, near, far) };
}

/**
 * The viewport at another zoom that keeps what is at `point`, in the pane's pixels, still. Where
 * the boxes swap between their forms and their titles, the point goes along with the nearest box.
 */
function zoomedStages(now: Viewport, point: XYPosition, zoom: number, layouts: Layouts): Viewport {
  const isFar = zoom < FAR_ZOOM;
  if (now.zoom < FAR_ZOOM === isFar) {
    return zoomedAt(now, point, zoom);
  }
  const there = anchorAt(now, point, layouts)[isFar ? 'far' : 'near'];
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
  staged: {
    near: Readonly<Ref<LaidOutNetwork>>;
    far: Readonly<Ref<LaidOutNetwork>>;
    /** Where the stages and the boxes sit as the network runs one way, whichever way it runs now. */
    rectsIn: (direction: NetworkDirection) => Layouts;
  };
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
  layouts: Readonly<Ref<Layouts>>,
  rem: Readonly<Ref<number>>,
  glide: Glide,
) {
  const { viewport } = useVueFlow();
  const { dimensions } = storeToRefs(useVueFlowStore());

  /** Zooms by a wheel with Ctrl held, as a pinch arrives, or with Command held. */
  function zoomByWheel(event: WheelEvent, point: XYPosition) {
    const deltaY = event.ctrlKey ? event.deltaY : event.deltaY * SCROLL_SHARE;
    const now = viewport.value;
    const zoom = pinchedZoom(now.zoom, { deltaY, deltaMode: event.deltaMode }, range());
    glide.jump(zoomedStages(now, point, zoom, layouts.value));
  }

  /**
   * Zooms in, or out, by one press of its button, about the middle of the view. A press on the way
   * of another adds its step to that one's.
   */
  function zoomByButton(closer: boolean) {
    const now = glide.headed.value;
    const middle = { x: dimensions.value.width / 2, y: dimensions.value.height / 2 };
    const zoom = Math.min(range().max, now.zoom * (closer ? ZOOM_STEP : 1 / ZOOM_STEP));
    glide.to(zoomedStages(now, middle, zoom, layouts.value), anchorAt(now, middle, layouts.value));
  }

  return {
    /** Zooms by a wheel with Ctrl held, as a pinch arrives, or with Command held. */
    zoomByWheel,
    /** Zooms in, or out, by one press of its button, about the middle of the view. */
    zoomByButton,
    /** Why the network zooms out no further, or none while a zoom out would show more of it. */
    zoomEnd: computed(() =>
      zoomEndOf(glide.headed.value, dimensions.value, layouts.value.far.stages, rem.value),
    ),
    /** Whether the next press of Zoom Out is the last, which shows every stage. */
    isLastOut: computed(() => glide.headed.value.zoom / ZOOM_STEP <= range().min),
  };
}

/** Goes to every stage, and to the top of one. `stageTop` gives the viewport that shows the top of it. */
function useStageGoals(
  layouts: Readonly<Ref<Layouts>>,
  stageTop: (stage: Rect) => Viewport,
  rem: Readonly<Ref<number>>,
  glide: Glide,
) {
  const { viewport } = useVueFlow();
  const { dimensions } = storeToRefs(useVueFlowStore());

  /** Shows every stage, and with `glides` takes the box in the middle of the view straight there. */
  function showEvery(glides: boolean) {
    const every = everyStage(rem.value);
    if (glides) {
      const now = viewport.value;
      const { width, height } = dimensions.value;
      const middle = shownAt(now, { x: width / 2, y: height / 2 });
      const box = nearestTo(middle, layouts.value[now.zoom < FAR_ZOOM ? 'far' : 'near']);
      glide.to(every, box === undefined ? undefined : anchorOf(box, layouts.value));
    } else {
      glide.jump(every);
    }
  }

  /** Glides to the top of the stage at this place in the row. */
  function showTop(place: number) {
    glide.to(stageTop(layouts.value.near.stages[place]!), anchorOfStage(place, layouts.value));
  }

  return {
    /** Shows every stage, with a glide or at once. */
    showEvery,
    /** Glides to the top of the stage at this place in the row. */
    showTop,
  };
}

/** Moves the view of a network of stages, and says which stage is in the middle of it. */
export function useStageView(
  props: { stages: boolean; maxZoom: number; opensOn?: string; direction: NetworkDirection },
  { staged, heads, rem }: StagesDrawn,
  pane: Readonly<Ref<HTMLElement | null>>,
  glide: Glide,
  use: () => InUse,
) {
  const { dimensions } = storeToRefs(useVueFlowStore());
  const near = computed(() => rectsOf(staged.near.value.nodes));
  const far = computed(() => rectsOf(staged.far.value.nodes));
  // Below the zoom that shows every stage, no title would be large enough to read.
  const range = () => ({ min: EVERY_ZOOM, max: props.maxZoom });
  const at = computed(() =>
    stageInView(glide.headed.value, dimensions.value, near.value.stages, props.direction),
  );
  const layouts = computed(() => ({ near: near.value, far: far.value }));
  /** The viewport that shows the top of a stage. */
  const stageTop = (stage: Rect) =>
    topOf(dimensions.value, stage, range(), rem.value, props.direction);

  const { showEvery, showTop } = useStageGoals(layouts, stageTop, rem, glide);
  /** The viewport that shows a whole box, or the top of one too tall for the pane. */
  const boxTop = (box: Rect) => wholeOf(dimensions.value, box, range(), rem.value, props.direction);
  const { went, ...turns } = useStageTurn(
    props,
    staged.rectsIn,
    layouts,
    { stageTop, boxTop, everyTop: () => everyStage(rem.value) },
    glide,
  );
  const measured = computed(() => props.stages && isMeasured(near.value, heads.value));
  const { showBox, revealBox } = useBoxView(
    layouts,
    measured,
    boxTop,
    (box) => went(box),
    glide,
    use,
  );

  /** The place of a stage in the row, or -1 for one that is not there. */
  const placeOf = (stage: string | undefined) => near.value.ids.indexOf(stage ?? '');

  /**
   * The viewport that shows every stage. For no place, it is the first view, on the top of the stage
   * that the network opens on, or on every stage where it names none.
   */
  function homeOf(place: 'every' | undefined): Viewport {
    const first = place === 'every' ? undefined : near.value.stages[placeOf(props.opensOn)];
    return first === undefined ? everyStage(rem.value) : stageTop(first);
  }

  /** Goes to the top of a stage, and with `focus` puts the focus on its name. */
  function goTo(stage: string, focus: boolean) {
    showTop(placeOf(stage));
    if (focus) {
      focusName(pane.value!, stage);
    }
  }

  const zooms = useStageZoom(range, layouts, rem, glide);

  return {
    /** Whether there are stages, and every box in them has measured itself. */
    measured,
    /** Where the stages and the boxes sit, from near and from far. */
    layouts,
    /** The place in the row of the stage in the middle of the view, or -1 while every stage shows. */
    at,
    /** Shows every stage, with a glide or at once. */
    showEvery,
    /** The viewport that shows every stage, or the first view of the network. */
    homeOf,
    /** Glides to the top of the stage at this place in the row. */
    showTop,
    /** Shows a whole box, or the top of one too tall for the pane, with a glide or at once. */
    showBox,
    /** Shows a box as `showBox` does where it is out of the pane. One that shows moves nothing. */
    revealBox,
    /** Goes to the top of a stage, and with `focus` puts the focus on its name. */
    goTo,
    ...zooms,
    ...turns,
  };
}
