/**
 * What the person does over stages: they light a path, and move a box by its grip. The line at the
 * foot of the network says what the last of these did.
 */
import { useVueFlow } from '@vue-flow/core';
import type { XYPosition } from '@vue-flow/core';
import { shallowRef, watch } from 'vue';
import type { Ref, ShallowRef } from 'vue';
import type { Carrying } from './edge-pan.ts';
import type { LaidOutNetwork } from './expand.ts';
import type { Glide } from './glide.ts';
import { inField, useEscapeOnPage, useLitPath, usePresses } from './lit-path.ts';
import { useGripFocus, useMoves, useShowRect } from './moves.ts';
import type { MoveProps, MovesOf } from './moves.ts';
import { cornerIn } from './stage-layout.ts';
import type { LitPath, WireEnd } from './types.ts';

/** What the stages ask of the editor. */
export interface StageAsks {
  /** Shows a box at a size to read. */
  showBox: (box: string) => void;
  /** Asks the app to move a box to a place. */
  place: MovesOf['ask'];
  /** Asks the app for the change that a button names, whose words the line says again. */
  change: {
    /** Asks for a node where an add button of a node stands. */
    add: (node: string, button: string) => void;
    /** Asks for the nodes of a frame in their own order. */
    putInOrder: (frame: string) => void;
    /** Asks for a node to go. */
    remove: (node: string) => void;
  };
}

/**
 * The line at the foot of the network. It says the app's words as they change. It says them again
 * once the app answers a press of a button, though they are the same. Each time has a number of its
 * own, so the page draws the words anew, and a screen reader hears them.
 */
function useLine(props: { says: string; nodes: unknown }) {
  const line = shallowRef({ words: props.says, time: 0 });
  /** Whether the person asked for a change that the app has not answered. */
  let asked = false;
  function say(words: string) {
    asked = false;
    line.value = { words, time: line.value.time + 1 };
  }
  watch([() => props.says, () => props.nodes], ([says], [before]) => {
    if (asked || says !== before) {
      say(says);
    }
  });
  /** Asks the app for a change, and says its words again once it answers. */
  const asking =
    <Args extends unknown[]>(ask: (...args: Args) => void) =>
    (...args: Args) => {
      asked = true;
      ask(...args);
    };
  return { line, say, asking };
}

/** Where the things that the editor draws are in the network. */
function usePlaces(flow: Readonly<Ref<LaidOutNetwork>>) {
  const { screenToFlowCoordinate } = useVueFlow();
  return {
    /** Where a point of the page is. */
    pointAt: (at: XYPosition) => screenToFlowCoordinate(at),
    /** Where the corner of a node is. */
    cornerOf: (node: string) => cornerIn(flow.value.nodes, node),
  };
}

/** Follows the person's presses, keys and grips over the stages that the editor draws. */
export function useStageUse(
  props: MoveProps & {
    stages: boolean;
    chooseSeveral: boolean;
    says: string;
    lit?: LitPath;
  },
  chosen: {
    selected: Ref<string | undefined>;
    item: Ref<string | undefined>;
    also: Ref<string[]>;
    wireFrom: ShallowRef<WireEnd | undefined>;
    placed: MovesOf['placed'];
    carrying: Carrying;
  },
  drawn: Pick<MovesOf, 'far' | 'nodeOf' | 'rectAt' | 'pane'> & {
    apart: (one: string, other: string) => boolean;
    flow: Readonly<Ref<LaidOutNetwork>>;
  },
  { showBox, place, change }: StageAsks,
  glide: Glide,
) {
  const { selected, item, wireFrom, placed, carrying } = chosen;
  const { line, say, asking } = useLine(props);

  const lit = useLitPath(props, selected, item);
  const { letGo, choose, light, began, clicked } = usePresses(props, chosen, lit.isPressed, {
    nodeOf: drawn.nodeOf,
    apart: drawn.apart,
    showBox,
    said: () => line.value.words !== props.says && say(props.says),
  });
  const show = useShowRect(glide, drawn.pane);
  const moves = useMoves({ ...drawn, props, placed, carrying, show, say, ask: place });
  useGripFocus(drawn.pane, drawn.flow);

  /**
   * Ends a started wire on Escape, or puts the light out over stages, and keeps that Escape from
   * closing anything else. In a field, Escape is the field's own.
   */
  function escaped(event: KeyboardEvent) {
    if (wireFrom.value !== undefined) {
      wireFrom.value = undefined;
      event.stopPropagation();
    } else if (props.stages && selected.value !== undefined && !inField(event)) {
      letGo();
      event.stopPropagation();
    }
  }
  useEscapeOnPage(drawn.pane, escaped);

  return {
    /** What the line at the foot of the network says, and the number of times that it spoke. */
    line,
    /** Lets go of every chosen node, which puts the light out. */
    letGo,
    /** Chooses a node, or over stages, zooms to the box and lights its path. */
    choose,
    /** Remembers what a press began on. */
    began,
    /** Lights the path of what a click is on, where no control of its own took it. */
    clicked,
    /** Ends a started wire on Escape, or puts the light out. */
    escaped,
    /** What each node reads of all this, and asks of it. */
    shared: {
      ...lit,
      /** Lights the path of a box, or of a row or an item in it, or puts it out on a second press. */
      light,
      ...moves,
      ...usePlaces(drawn.flow),
      /** The one thing that the person carries: a box or a row of a list. */
      carrying,
      /** Pans the network by the least that shows a part of it. */
      show,
      /** Asks for a node where an add button stands. */
      add: asking(change.add),
      /** Asks for the nodes of a frame in their own order. */
      putInOrder: asking(change.putInOrder),
      /** Asks for a node to go. */
      remove: asking(change.remove),
      /** Says something on the line at the foot of the network. */
      say,
    },
  };
}
