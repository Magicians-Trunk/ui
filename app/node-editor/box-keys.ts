/**
 * The keyboard over stages. The arrow keys go from the title of a box or a frame to the nearest one
 * that way. Tab stops at one box of each stage, the one that had the focus last, with its own
 * controls. So a stage with many boxes takes few presses.
 */
import type { Node, Rect } from '@vue-flow/core';
import type { Ref } from 'vue';
import type { PlacedNode } from './expand.ts';
import { EDITOR_NODE_TYPE } from './network.ts';
import { FRAME_NODE_TYPE, placesOf } from './stage-layout.ts';

/** The way that each arrow key goes. */
const WAYS: Record<string, { axis: 'x' | 'y'; sign: 1 | -1 }> = {
  ArrowRight: { axis: 'x', sign: 1 },
  ArrowLeft: { axis: 'x', sign: -1 },
  ArrowDown: { axis: 'y', sign: 1 },
  ArrowUp: { axis: 'y', sign: -1 },
};
/** How much farther a stop counts that stands aside from the way than one straight ahead. */
const ASIDE = 2;
/** What the arrow keys go to: the title of a box, and the title of a frame. */
const TITLES = '[data-choose], [data-frame-title]';
/** What Tab can stop at. */
const CONTROLS = 'button, input, select, textarea, a[href], summary, [tabindex]';

/** A box or the title of a frame, where the arrow keys stop. */
interface StageStop {
  id: string;
  /** The stage that it is in, or that it names. */
  stage: string;
  /** Whether it is the title of a frame. */
  frame: boolean;
  rect: Rect;
}

/** Reads where each box and the title of each frame of a layout sits, in the Tab order. */
function stopsOf(nodes: Node<PlacedNode>[]): StageStop[] {
  const places = placesOf(nodes);
  const holders = new Map(nodes.map(({ id, parentNode }) => [id, parentNode]));
  const stageOf = (id: string): string => {
    const holder = holders.get(id);
    return holder === undefined ? id : stageOf(holder);
  };
  return nodes
    .filter(({ type }) => type === EDITOR_NODE_TYPE || type === FRAME_NODE_TYPE)
    .map(({ id, type, data }) => {
      const frame = type === FRAME_NODE_TYPE;
      const rect = places.get(id)!;
      const height = frame ? data!.staged!.head : rect.height;
      return { id, stage: stageOf(id), frame, rect: { ...rect, height } };
    });
}

/** Where a stop starts and ends along an axis. */
const stretch = ({ rect }: StageStop, axis: 'x' | 'y') =>
  axis === 'x' ? [rect.x, rect.x + rect.width] : [rect.y, rect.y + rect.height];

/** How far apart two stretches are, or less than nothing where they overlap. */
const apart = ([start, end]: number[], [from, to]: number[]) =>
  Math.max(from! - end!, start! - to!);

/**
 * How far a stop is from another on the way of an arrow key, or none where it is not that way. Up
 * and down stay in a column. Left and right go from box to box, and from the title of a frame to
 * that of another.
 */
function distance(from: StageStop, to: StageStop, { axis, sign }: (typeof WAYS)[string]) {
  const [start, end] = stretch(from, axis);
  const [near, far] = stretch(to, axis);
  const ahead = sign === 1 ? near! - end! : start! - far!;
  const across = axis === 'x' ? 'y' : 'x';
  const aside = Math.max(0, apart(stretch(from, across), stretch(to, across)));
  const takes = axis === 'y' ? aside === 0 : from.frame === to.frame;
  return ahead >= 0 && takes ? ahead + aside * ASIDE : undefined;
}

const shows = (control: HTMLElement) => control.checkVisibility({ visibilityProperty: true });

/** The box that a control is in, by its id. */
const boxOf = (control: Element) => control.closest<HTMLElement>('[data-node]')?.dataset.node;

/** The title of a stop in the network, where it shows one. */
function titleOf(pane: HTMLElement, { id, frame }: StageStop) {
  const title = frame
    ? `[data-frame="${id}"] [data-frame-title]`
    : `[data-node="${id}"] [data-choose]`;
  return [...pane.querySelectorAll<HTMLElement>(title)].find(shows);
}

/** Goes from a title to the nearest one on the way of an arrow key. */
function step(event: KeyboardEvent, pane: HTMLElement, title: Element, stops: StageStop[]) {
  const { node, frame } = title.closest<HTMLElement>('[data-node], [data-frame]')!.dataset;
  const from = stops.find(({ id }) => id === (node ?? frame));
  // The page can still draw a box that the network has no more.
  if (from === undefined) {
    return;
  }
  const [nearest] = stops
    .filter((stop) => stop !== from)
    .flatMap((stop) => {
      const far = distance(from, stop, WAYS[event.key]!);
      const to = titleOf(pane, stop);
      return far === undefined || to === undefined ? [] : [{ far, to }];
    })
    .toSorted((one, other) => one.far - other.far);
  if (nearest) {
    event.preventDefault();
    nearest.to.focus({ preventScroll: true });
  }
}

/**
 * Tells whether Tab passes over a control: that of a box which its stage does not keep. `kept` has
 * the box of each stage that had the focus last. A stage with none, or whose box has gone, keeps
 * its first.
 */
function passesOver(stops: StageStop[], kept: ReadonlyMap<string, string>) {
  const boxes = stops.filter(({ frame }) => !frame);
  const stages = new Map(boxes.map(({ id, stage }) => [id, stage]));
  const keeps = new Map(boxes.toReversed().map(({ id, stage }) => [stage, id]));
  for (const [stage, box] of kept) {
    if (stages.get(box) === stage) {
      keeps.set(stage, box);
    }
  }
  const stopsAt = new Set(keeps.values());
  return (control: Element) => {
    const box = boxOf(control);
    return box !== undefined && !stopsAt.has(box);
  };
}

/** The controls that Tab goes to after what has the focus, or with Shift those before it, in order. */
function controlsFrom(pane: HTMLElement, active: Element, back: boolean) {
  const controls = [...pane.querySelectorAll<HTMLElement>(CONTROLS)].filter(
    (control) => control === active || (control.tabIndex >= 0 && shows(control)),
  );
  const at = controls.findIndex((control) => control === active);
  return back ? controls.slice(0, at).toReversed() : controls.slice(at + 1);
}

/** The keys of the network that `pane` shows, with the nodes as the editor laid them out. */
export function useBoxKeys(
  props: { stages: boolean },
  pane: Readonly<Ref<HTMLElement | null>>,
  nodes: () => Node<PlacedNode>[],
) {
  /** The box of each stage that had the focus last, by the stage. */
  const kept = new Map<string, string>();
  /** Whether Tab leaves the network now, through its last control. */
  let leaving = false;
  const focusedIn = () => pane.value!.ownerDocument.activeElement!;

  /**
   * Has Tab pass over the boxes that their stages do not keep. The browser moves the focus wherever
   * the next control is not one of those.
   */
  function tab(event: KeyboardEvent, active: Element) {
    const rest = controlsFrom(pane.value!, active, event.shiftKey);
    const passed = passesOver(stopsOf(nodes()), kept);
    if (rest[0] === undefined || !passed(rest[0])) {
      return;
    }
    const next = rest.find((control) => !passed(control));
    if (next) {
      event.preventDefault();
      next.focus({ preventScroll: true });
      return;
    }
    leaving = true;
    rest.at(-1)!.focus({ preventScroll: true });
    leaving = false;
  }

  return {
    /** Hears a key in the network. */
    pressed(event: KeyboardEvent) {
      if (!props.stages || event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      const active = focusedIn();
      if (event.key === 'Tab') {
        tab(event, active);
      } else if (!event.shiftKey && event.key in WAYS && active.matches(TITLES)) {
        step(event, pane.value!, active, stopsOf(nodes()));
      }
    },
    /** Keeps the box that takes the focus for its stage. Whether the focus stays in the network. */
    focused() {
      const box = props.stages && !leaving ? boxOf(focusedIn()) : undefined;
      const stop = box === undefined ? undefined : stopsOf(nodes()).find(({ id }) => id === box);
      if (stop !== undefined) {
        kept.set(stop.stage, stop.id);
      }
      return !leaving;
    },
  };
}
