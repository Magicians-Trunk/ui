/**
 * The move of a box by its grip. The editor lays the network out with the box at the place where it
 * would land, so the others make room, and a dashed slot shows the place. By pointer, the box
 * follows the pointer, and lands at the place nearest to it, of those that the app takes. By keyboard, the arrow keys go through
 * the places in their order. The box keeps its new place until the app gives the network again.
 */
import { storeToRefs, useVueFlow, useVueFlowStore } from '@xyflow/vue';
import type { Rect, XYPosition } from '@xyflow/vue';
import { computed, shallowRef, watch } from 'vue';
import type { Ref, ShallowRef } from 'vue';
import { remIn } from '../theme/rem.ts';
import type { Carrying } from './edge-pan.ts';
import type { Glide } from './glide.ts';
import type { PlacedMove } from './move-place.ts';
import { spotsApart, stepAt } from './move-spots.ts';
import type { Spot } from './move-spots.ts';
import { saysLifted, saysMoved, saysPlace, saysStayed, saysTakenBack } from './move-words.ts';
import { spokenName } from './network.ts';
import { shift } from './pane-gestures.ts';
import type { EditorNode, MovePlace } from './types.ts';

/** The most that each side of the view keeps clear of a box that the keys move, in rem. */
const CLEAR = { side: 1, foot: 4 };

/** The styles that hold how far the pointer carries a node from its slot. */
const CARRIED = { x: '--carried-x', y: '--carried-y' };

/** The place where a node is now. An app that gives none for a node with a grip has a bug. */
export function placeNow(node: string, places: MovePlace[]): MovePlace {
  const place = places.find(({ now }) => now);
  if (place === undefined) {
    throw new Error(`No place that the app gave for the node ${node} is where it is now.`);
  }
  return place;
}

/** What a move reads of the editor's props. */
export interface MoveProps {
  /** The network that the app gives. */
  nodes: EditorNode[];
  /** The places that a node can move to. */
  placesOf: (node: string) => MovePlace[];
}

/** What a move reads of the editor, and what it asks of it. */
export interface MovesOf {
  /** The network, and the places that the app gives a node. */
  props: MoveProps;
  /** The box on the move, at the place where it would land. */
  placed: ShallowRef<PlacedMove | undefined>;
  /** Where a box sits at a place, or nothing where the editor doesn't draw it there. */
  rectAt: (box: string, place: MovePlace, far: boolean) => Rect | undefined;
  /** Whether the boxes show only their titles. */
  far: Readonly<Ref<boolean>>;
  /** The node with an id, where the editor draws it. */
  nodeOf: (id: string) => EditorNode | undefined;
  /** The pane that the network draws in. */
  pane: Readonly<Ref<HTMLElement | null>>;
  /** The one thing that the person carries in the editor. */
  carrying: Carrying;
  /** Pans by the least that shows a box. */
  show: (rect: Rect) => void;
  /** Says something on the line at the foot of the network. */
  say: (words: string) => void;
  /** Asks the app to move the box to a place. */
  ask: (node: string, place: string) => void;
}

/** The element that Vue Flow draws the carried box in, which the pointer takes away from its slot. */
function useCarriedElement(pane: Readonly<Ref<HTMLElement | null>>) {
  let element: HTMLElement | undefined;
  return {
    /** Takes the element of a box. */
    take(node: string) {
      element = Array.from(pane.value!.querySelectorAll<HTMLElement>('.vue-flow__node')).find(
        (each) => each.dataset['id'] === node,
      );
    },
    /** Puts it so far from its slot. */
    put({ x, y }: XYPosition) {
      element!.style.setProperty(CARRIED.x, `${x}px`);
      element!.style.setProperty(CARRIED.y, `${y}px`);
    },
    /** Puts it back in its slot. */
    letGo() {
      element!.style.removeProperty(CARRIED.x);
      element!.style.removeProperty(CARRIED.y);
    },
  };
}

/** The places that the box on the move can land at, and the spot of each that the editor draws. */
function useSpots({ placed, rectAt, far, pane }: MovesOf) {
  const { viewport } = useVueFlow();
  const places = shallowRef<MovePlace[]>([]);
  const spots = computed(() => {
    const { node } = placed.value!;
    const drawn = places.value.flatMap((place) => {
      const rect = rectAt(node, place, far.value);
      return rect === undefined ? [] : [{ place, rect }];
    });
    return spotsApart(drawn, stepAt(viewport.value.zoom, remIn(pane.value!.ownerDocument)));
  });
  return { places, spots };
}

/** Pans by the least that shows a box or a row where the keys moved it. */
export function useShowRect(glide: Glide, pane: Readonly<Ref<HTMLElement | null>>) {
  const { viewport } = useVueFlow();
  const { dimensions } = storeToRefs(useVueFlowStore());
  return ({ x, y, width, height }: Rect) => {
    const { x: left, y: top, zoom } = viewport.value;
    const rem = remIn(pane.value!.ownerDocument);
    const end = { x: dimensions.value.width, y: dimensions.value.height };
    const at = { x: x * zoom + left, y: y * zoom + top };
    const by = {
      x: shift([at.x, at.x + width * zoom], [CLEAR.side * rem, end.x - CLEAR.side * rem]),
      y: shift([at.y, at.y + height * zoom], [CLEAR.side * rem, end.y - CLEAR.foot * rem]),
    };
    glide.jump({ x: left + by.x, y: top + by.y, zoom });
  };
}

/**
 * Whether the person carries this box. Each grip tells of its own press, which counts for nothing
 * where the editor refused its lift, or the app took the box out.
 */
const isCarried = ({ value }: MovesOf['placed'], node: string) =>
  value?.carried === true && value.node === node;

/** The end of a move: the person puts the box down or takes it back, or the app gives the network. */
function useMoveEnd(
  { props, placed, nodeOf, carrying, say, ask }: MovesOf,
  { places, spots }: ReturnType<typeof useSpots>,
  element: ReturnType<typeof useCarriedElement>,
  label: () => string,
) {
  /** Lets go of the box. */
  function letGo() {
    carrying.end();
    element.letGo();
  }

  /** Takes the box back to where it was. */
  function back(node: string, why?: string) {
    if (!isCarried(placed, node)) {
      return;
    }
    letGo();
    placed.value = undefined;
    say(saysTakenBack(label(), why));
  }

  /** Puts the box down where it is, and asks the app for the move. */
  function drop(node: string) {
    if (!isCarried(placed, node)) {
      return;
    }
    const { place, aside } = placed.value!;
    letGo();
    if (place.now) {
      placed.value = undefined;
      say(saysStayed(label()));
      return;
    }
    placed.value = { node, place, aside, carried: false };
    say(saysMoved(label(), place.says));
    ask(node, place.id);
  }

  /**
   * Follows the network that the app gives. After a move, that is the answer to it. While the
   * person still carries the box, it goes on from the same place, or goes back where that is gone.
   */
  function given() {
    const move = placed.value;
    if (move === undefined) {
      return;
    }
    if (!move.carried) {
      placed.value = undefined;
      return;
    }
    places.value = nodeOf(move.node) === undefined ? [] : props.placesOf(move.node);
    const place = places.value.find(({ id }) => id === move.place.id);
    if (place === undefined) {
      back(move.node);
      return;
    }
    const { aside } = spots.value.find((spot) => spot.place === place)!;
    placed.value = { ...move, place, aside };
  }
  watch(() => props.nodes, given);

  return {
    /** Puts it down where it is. */
    drop,
    /** Takes it back to where it was. */
    back,
  };
}

/** The person's move of a box, from its lift until they put it down or take it back. */
export function useMoves(of: MovesOf) {
  const { props, placed, nodeOf, pane, carrying, show, say } = of;
  const { screenToFlowPosition } = useVueFlow();
  const landing = useSpots(of);
  const { places, spots } = landing;
  /** Where the pointer holds the box, from the box's corner. */
  let hold: XYPosition = { x: 0, y: 0 };
  const element = useCarriedElement(pane);
  /** The box's name, which the words say, though the app takes the box out. */
  let label = '';

  const rectOf = ({ id }: MovePlace) => spots.value.find(({ place }) => place.id === id)!.rect;

  /** Shows the box at another place, and says where that is. */
  function aim({ place, aside }: Spot) {
    const move = placed.value!;
    if (place.id !== move.place.id) {
      placed.value = { ...move, place, aside };
      say(saysPlace(label, place.says, place.refused));
    }
  }

  /**
   * Lifts a box, with the pointer at a point of the page, or with no drag. The person carries one
   * thing at a time, so a second finger lifts nothing.
   */
  function lift(node: string, at?: XYPosition) {
    if (!carrying.start()) {
      return;
    }
    places.value = props.placesOf(node);
    const place = placeNow(node, places.value);
    placed.value = { node, place, aside: 0, carried: true };
    element.take(node);
    label = spokenName(nodeOf(node)!);
    const { x, y, width, height } = rectOf(place);
    const point = at && screenToFlowPosition(at);
    // A press puts down a box that no drag holds with its middle there.
    hold = point ? { x: point.x - x, y: point.y - y } : { x: width / 2, y: height / 2 };
    say(saysLifted(label, at !== undefined));
  }

  /** Carries the box along with the pointer, over the place nearest to it that the app takes. */
  function carry(node: string, at: XYPosition) {
    if (!isCarried(placed, node)) {
      return;
    }
    const point = screenToFlowPosition(at);
    const corner = { x: point.x - hold.x, y: point.y - hold.y };
    const away = ({ rect }: Spot) => Math.hypot(rect.x - corner.x, rect.y - corner.y);
    const spot = spots.value
      .filter(({ place }) => place.refused === undefined)
      .reduce((nearest, each) => (away(each) < away(nearest) ? each : nearest));
    aim(spot);
    element.put({ x: corner.x - spot.rect.x, y: corner.y - spot.rect.y });
    carrying.follow(at, () => carry(node, at));
  }

  /** Moves the box to the next place in their order, or to the one before. */
  function step(by: 1 | -1) {
    const now = spots.value.findIndex(({ place }) => place.id === placed.value!.place.id);
    const next = spots.value[now + by];
    if (next !== undefined) {
      aim(next);
      show(next.rect);
    }
  }

  return {
    /** Lifts it, with the pointer at a point of the page, or with the keys. */
    lift,
    /** Carries it along with the pointer. */
    carry,
    /** Moves it to its next place, or to the one before. */
    step,
    ...useMoveEnd(of, landing, element, () => label),
  };
}

/** How many frames a grip tries to take the focus back in: a few more than a box takes to draw. */
export const FOCUS_FRAMES = 10;

/**
 * Gives a grip the focus back, where the page dropped it. Vue Flow takes the nodes a few ticks after
 * the app gives them, and hides a box that goes to another stage until it measures it. A hidden grip
 * takes no focus, so it tries again on the next frame.
 */
function giveBack(grip: HTMLElement, frames: number) {
  const page = grip.ownerDocument;
  if (page.activeElement !== page.body) {
    return;
  }
  grip.focus({ preventScroll: true });
  if (page.activeElement !== grip && frames > 1) {
    page.defaultView!.requestAnimationFrame(() => giveBack(grip, frames - 1));
  }
}

/**
 * Gives a grip the focus back after a move. The app's answer puts the boxes in a new order in the
 * page, and an element that moves there loses the focus.
 */
export function useGripFocus(
  pane: Readonly<Ref<HTMLElement | null>>,
  flow: Readonly<Ref<unknown>>,
) {
  /** Remembers the grip that has the focus, and gives it back from the next frame on. */
  function keep() {
    const held = pane.value?.querySelector<HTMLElement>('[data-grip]:focus');
    if (held) {
      const view = held.ownerDocument.defaultView!;
      view.requestAnimationFrame(() => giveBack(held, FOCUS_FRAMES));
    }
  }
  watch(flow, keep);
}
