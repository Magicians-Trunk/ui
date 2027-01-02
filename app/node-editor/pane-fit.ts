/**
 * The fit of the network in its pane, and the zoom by one step. The network fits again as its pane
 * changes size, until the person moves or zooms it. A new fit starts that again. The view stays
 * where it is while the focus is in a form of a box, so no form leaves from under the keys. A network
 * of stages opens at the place that its parent kept, or else on its first view.
 */
import { getViewportForBounds, storeToRefs, useVueFlow, useVueFlowStore } from '@xyflow/vue';
import type { Dimensions, Viewport } from '@xyflow/vue';
import { computed, nextTick, watch } from 'vue';
import type { Ref } from 'vue';
import { isSame } from '../jsonforms/row.ts';
import type { NetworkCarrying } from './edge-pan.ts';
import type { Glide } from './glide.ts';
import type { PlacedMove } from './move-place.ts';
import { FIT_OPTIONS, MAP_SIZE, NARROW_PANE, ZOOM_STEP, zoomedAt } from './network.ts';
import { formAround } from './rows-away.ts';
import type { Layouts } from './stage-anchors.ts';
import type { NetworkDirection, StagesPlace, ZoomEnd } from './types.ts';

/** What the fit and the zoom ask of the view of a network of stages. */
export interface StagesFit {
  /** Whether there are stages, and every box in them has measured itself. */
  measured: Readonly<Ref<boolean>>;
  /** Why the network zooms out no further, or none while a zoom out would show more of it. */
  zoomEnd: Readonly<Ref<ZoomEnd | undefined>>;
  /** Whether the next press of Zoom Out is the last, which shows every stage. */
  isLastOut: Readonly<Ref<boolean>>;
  /** Shows every stage, with a glide or at once. */
  showEvery: (glides: boolean) => void;
  /** The viewport that shows every stage, or for no place, the first view of the network. */
  homeOf: (place: 'every' | undefined) => Viewport;
  /** The view that shows what a view showed while the network ran the other way. */
  turned: (now: Viewport, from: NetworkDirection) => Viewport;
  /** Goes on from the other way to a view, or to one that keeps the stage in view. */
  turn: (from: NetworkDirection, glides: boolean, goal?: Viewport) => void;
  /** Leaves the stage that holds a box where it draws, as the network turns. */
  holdBox: (from: NetworkDirection, box: string) => void;
  /** Whether the view is still where the person went to a box. */
  isAtBox: () => boolean;
  /** Leaves the stage of a box, or the one in view, where it draws, as the stages move. */
  hold: (shown: Layouts, way: NetworkDirection, box?: string) => void;
  /** Where the stages and the boxes sit, from near and from far. */
  layouts: Readonly<Ref<Layouts>>;
  /** Zooms in, or out, by one press of its button, about the middle of the view. */
  zoomByButton: (closer: boolean) => void;
}

/** What the buttons and the map of the network go by, as its pane and its view stand. */
function paneLook(view: StagesFit) {
  const { dimensions } = storeToRefs(useVueFlowStore());
  return {
    /** Why a network of stages zooms out no further, where it doesn't. */
    zoomEnd: view.zoomEnd,
    /** The size of the map of the network, which goes by the width of the pane. */
    mapSize: computed(() =>
      dimensions.value.width < NARROW_PANE ? MAP_SIZE.narrow : MAP_SIZE.wide,
    ),
  };
}

/**
 * What the fit reads of the editor's props.
 *
 * @public
 */
export interface FitProps {
  /** The way that the network runs. */
  direction: NetworkDirection;
  /** Whether the network is of stages. */
  stages: boolean;
  /** The least zoom. */
  minZoom: number;
  /** The most zoom. */
  maxZoom: number;
  /** The viewport that shows the whole network in a pane of a size, where the parent gives one. */
  fitViewport?: (pane: Dimensions) => Viewport;
}

/**
 * Zooms in, or out, by one step about the middle of the view. The last step out over stages shows
 * every stage, as Everything does.
 */
function zoomSteps(props: FitProps, view: StagesFit, showEvery: () => void, glide: Glide) {
  const { dimensions } = storeToRefs(useVueFlowStore());
  return (closer: boolean) => {
    if (!props.stages) {
      const now = glide.headed.value;
      const middle = { x: dimensions.value.width / 2, y: dimensions.value.height / 2 };
      const zoom = now.zoom * (closer ? ZOOM_STEP : 1 / ZOOM_STEP);
      const inRange = Math.min(props.maxZoom, Math.max(props.minZoom, zoom));
      glide.to(zoomedAt(now, middle, inRange));
    } else if (!closer && view.isLastOut.value) {
      showEvery();
    } else {
      view.zoomByButton(closer);
    }
  };
}

/** The viewport that shows every node, as Vue Flow fits them, or the view of a network of none. */
function useEveryNode(props: FitProps) {
  const { getNodesBounds, viewport } = useVueFlow();
  const { nodeLookup } = useVueFlowStore();
  const { dimensions } = storeToRefs(useVueFlowStore());
  return (): Viewport => {
    const drawn = [...nodeLookup.values()].filter(
      ({ measured }) => Boolean(measured.width) && Boolean(measured.height),
    );
    const { width, height } = dimensions.value;
    return drawn.length === 0
      ? viewport.value
      : getViewportForBounds(
          getNodesBounds(drawn),
          width,
          height,
          props.minZoom,
          props.maxZoom,
          FIT_OPTIONS.padding,
        );
  };
}

/** What the person has in hand in the network. */
export interface InHand {
  /** The one thing that they carry. */
  carrying: NetworkCarrying;
  /** The box that they move by its grip, at the place where it would land. */
  placed: Readonly<Ref<PlacedMove | undefined>>;
}

/** The box of the form that has the focus, or none where no form of the network has it. */
export function useFocusedForm() {
  const { vueFlowRef } = storeToRefs(useVueFlowStore());
  return () => {
    const flow = vueFlowRef.value!;
    const form = formAround(flow.ownerDocument.activeElement!);
    return form !== null && flow.contains(form)
      ? form.closest('[data-node]')!.getAttribute('data-node')!
      : undefined;
  };
}

/** Keeps what the last fit showed, so a view that still fits goes on fitting its pane. */
function useFitted(
  props: FitProps,
  view: StagesFit,
  place: Ref<StagesPlace | undefined>,
  glide: Glide,
) {
  /** The viewport that the last fit gave, which the view keeps until the person moves it. */
  let fitted: Viewport | undefined;
  /** The place in a network of stages that the last fit showed, or none for its first view. */
  let fittedPlace: StagesPlace | undefined;

  /** The place of a viewport, which goes by the way that the stages run. */
  const placeAt = (now: Viewport): StagesPlace =>
    props.direction === 'down' ? { ...now, down: true } : { ...now };

  /** Shows a place in a network of stages, or its first view where there is none. */
  function show(at: StagesPlace | undefined, glides: boolean) {
    if (at === undefined) {
      glide.jump(view.homeOf(at));
    } else if (at === 'every') {
      view.showEvery(glides);
    } else {
      const { down, ...left } = at;
      const from = down ? 'down' : 'right';
      glide.jump(from === props.direction ? left : view.turned(left, from));
    }
    fitted = glide.headed.value;
    fittedPlace = at;
  }

  watch(glide.headed, (now) => {
    if (props.stages && fitted !== undefined) {
      // Back where the last fit left it, the view fits again as the pane changes size.
      place.value = isSame(fitted, now) ? fittedPlace : placeAt(now);
    }
  });

  /** The view that the last fit showed, where the view still fits: every stage or the first view. */
  const homeNow = () =>
    typeof fittedPlace !== 'object' && isSame(fitted, glide.headed.value)
      ? { place: fittedPlace, view: view.homeOf(fittedPlace) }
      : undefined;
  /** Takes the view that the network goes to now as the one that the last fit gave. */
  function keep(home: ReturnType<typeof homeNow>) {
    fitted = glide.headed.value;
    fittedPlace = home === undefined ? placeAt(fitted) : home.place;
    place.value = fittedPlace;
  }

  return {
    show,
    homeNow,
    keep,
    /** Takes a viewport as the one that the last fit gave. */
    take: (now: Viewport) => (fitted = now),
    /** Whether a fit gave a viewport. */
    isGiven: () => fitted !== undefined,
    /** Whether the view is still where the last fit left it. */
    isFitted: () => isSame(fitted, glide.headed.value),
  };
}

/** Keeps a stage where the person sees it as the network turns, and as the stages above it change. */
function useStagesKept(
  props: FitProps,
  view: StagesFit,
  fitted: ReturnType<typeof useFitted>,
  { carrying, placed }: InHand,
  formBox: () => string | undefined,
  glide: Glide,
) {
  /** Has what the person carries follow the pointer, once the boxes draw in their new places. */
  const again = () => void nextTick(carrying.again);

  /**
   * Keeps the stage in view as the network turns. A view that still fits the pane goes on fitting it,
   * as the pane changes size after the turn. A form that has the focus stays where it is. While the
   * person carries something, the view goes there at once, so it doesn't move under the pointer.
   */
  function turned(_: NetworkDirection, from: NetworkDirection) {
    if (!props.stages || !fitted.isGiven()) {
      return;
    }
    const form = formBox();
    const home = form === undefined ? fitted.homeNow() : undefined;
    if (form === undefined) {
      view.turn(from, !carrying.isBusy(), home?.view);
    } else {
      view.holdBox(from, form);
    }
    fitted.keep(home);
    again();
  }
  watch(() => props.direction, turned);

  /** Whether every box had measured itself, so the network has its first view. */
  let isOpen = false;
  /** What says where the stages and their boxes sit. */
  const stood = () =>
    props.stages
      ? { layouts: view.layouts.value, placed: placed.value, way: props.direction }
      : undefined;
  /**
   * Keeps the stage in view as one above it changes its height, or fits the view again where it still
   * fits. From left to right no stage is above another, so only the box that the person went to can
   * move. A box on the move makes room in the stages too, and there the view stays under the pointer.
   */
  function moved(now: ReturnType<typeof stood>, before: ReturnType<typeof stood>) {
    if (!isOpen || !now || !before || now.placed !== undefined || before.placed !== undefined) {
      return;
    }
    if (now.way !== before.way || (now.way === 'right' && !view.isAtBox())) {
      return;
    }
    const form = now.way === 'down' ? formBox() : undefined;
    const home = form === undefined ? fitted.homeNow() : undefined;
    if (home === undefined) {
      view.hold(before.layouts, now.way, form);
    } else if (!isSame(home.view, glide.headed.value)) {
      glide.jump(home.view);
      fitted.keep(home);
    }
    again();
  }
  watch(stood, moved);

  /** Says that every box has measured itself. */
  return () => (isOpen = true);
}

/** Fits the network that the editor shows, and zooms it by one step. */
export function usePaneFit(
  props: FitProps,
  view: StagesFit,
  place: Ref<StagesPlace | undefined>,
  hand: InHand,
  glide: Glide,
) {
  const { onInit } = useVueFlow();
  const { dimensions, fitViewOnInitDone } = storeToRefs(useVueFlowStore());
  const everyNode = useEveryNode(props);
  const formBox = useFocusedForm();
  const fitted = useFitted(props, view, place, glide);
  const open = useStagesKept(props, view, fitted, hand, formBox, glide);

  /** Fits the whole network in the pane, by the parent's layout where it gives one. */
  function fit(glides = false) {
    if (props.stages) {
      fitted.show(place.value, glides);
    } else {
      const whole = props.fitViewport?.(dimensions.value) ?? everyNode();
      (glides ? glide.to : glide.jump)(whole);
      fitted.take(glide.headed.value);
    }
  }
  /** Fits again, unless the focus is in a form of the network. */
  function refit() {
    if (formBox() === undefined) {
      fit();
    }
  }
  /** Glides to every stage, and shows it again as the pane changes size, until the person moves the view. */
  function showEvery() {
    place.value = 'every';
    // A parent that keeps the place gives it back only as it draws again.
    fitted.show('every', true);
  }
  function opened() {
    fit();
    open();
  }
  onInit(() => (props.stages || props.fitViewport !== undefined) && fit());
  watch(() => props.fitViewport, refit);
  // The frames have no height to read at before their boxes have measured themselves.
  watch(view.measured, opened, { flush: 'post', once: true });
  // Without a layout of the parent's, Vue Flow says when it has measured the nodes, before its own fit.
  watch(fitViewOnInitDone, () => fit());
  watch(
    () => [dimensions.value.width, dimensions.value.height],
    () => fitted.isFitted() && refit(),
  );

  return {
    ...paneLook(view),
    /** Fits the whole network in the pane, by the parent's layout where it gives one, or glides there. */
    fit,
    /** Glides to every stage, and shows it again as the pane changes size, until the person moves the view. */
    showEvery,
    /** Zooms in, or out, by one step about the middle of the view. */
    zoomBy: zoomSteps(props, view, showEvery, glide),
  };
}
