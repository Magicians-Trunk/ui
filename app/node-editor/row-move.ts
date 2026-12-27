/**
 * The move of a row of a list by its grip. The other rows make room, and a dashed slot shows where
 * the row would land. The rows keep their new places until the app gives them in their new order.
 */
import type { XYPosition } from '@vue-flow/core';
import { computed, shallowRef, watch } from 'vue';
import type { Ref } from 'vue';
import type { FormContext } from './editor-context.ts';
import { saysLifted, saysMoved, saysPlace, saysStayed, saysTakenBack } from './move-words.ts';
import { rowsMoved } from './network.ts';
import type { NodeRow } from './types.ts';

/** Where each row of a list starts once one of them moves, by its height, in the order they have now. */
export function topsOf(heights: number[], from: number, to: number): number[] {
  const tops: number[] = [];
  let top = 0;
  for (const row of rowsMoved([...heights.keys()], from, to)) {
    tops[row] = top;
    top += heights[row]!;
  }
  return tops;
}

/** A row on the move, by its place in the list. */
interface MovedRow {
  row: string;
  /** The row's label, which the words name it by, though the app takes the row out. */
  label: string;
  from: number;
  to: number;
  heights: number[];
  /** How far the pointer carries the row from where it was. */
  by: number | undefined;
  /** Whether the person still carries it. */
  carried: boolean;
}

/** How far each row draws from its place, and where the slot is, while a row moves. */
function shownOf({ row: moved, from, to, by, heights, carried }: MovedRow) {
  const before = topsOf(heights, from, from);
  const now = topsOf(heights, from, to);
  return {
    row: carried ? moved : undefined,
    shifts: now.map((top, row) => (row === from && by !== undefined ? by : top - before[row]!)),
    slot: carried ? { top: `${now[from]!}px`, height: `${heights[from]!}px` } : undefined,
  };
}

/**
 * The list that the row is in.
 *
 * @public
 */
export interface RowList {
  /** The id of the list's node. */
  node: string;
  /** The label of the node, as the words of a move say it. */
  nodeLabel: string;
  /** The rows in their order. */
  rows: NodeRow[];
}

const placeOf = ({ rows, nodeLabel }: RowList, { to }: MovedRow) =>
  `row ${to + 1} of ${rows.length} in ${nodeLabel}`;
/** The move of a row, while the person carries it. */
const carriedIn = ({ value }: Ref<MovedRow | undefined>, row: string) =>
  value?.carried === true && value.row === row ? value : undefined;

/** The height of each row of a list, as the page draws it. */
const heightsIn = (list: HTMLElement) =>
  Array.from(list.querySelectorAll<HTMLElement>(':scope > [data-item]'), (row) => row.offsetHeight);

/** The end of a move: the person puts the row down, or takes it back. */
function useRowEnd(list: RowList, editor: FormContext, moved: Ref<MovedRow | undefined>) {
  function drop(row: string) {
    const move = carriedIn(moved, row);
    if (move === undefined) {
      return;
    }
    editor.carrying.end();
    const { from, to, label } = move;
    if (to === from) {
      moved.value = undefined;
      editor.say(saysStayed(label));
      return;
    }
    moved.value = { ...move, by: undefined, carried: false };
    editor.say(saysMoved(label, placeOf(list, move)));
    const order = rowsMoved(list.rows, from, to);
    editor.reorder(
      list.node,
      order.map(({ id }) => id),
    );
  }

  function back(row: string, why?: string) {
    const move = carriedIn(moved, row);
    if (move !== undefined) {
      editor.carrying.end();
      moved.value = undefined;
      editor.say(saysTakenBack(move.label, why));
    }
  }

  /** The app's next network answers a move, also where it refuses it with the same rows. */
  function answered() {
    if (moved.value?.carried === false) {
      moved.value = undefined;
    }
  }
  watch(() => editor.given, answered);

  return {
    /** Puts it down where it is. */
    drop,
    /** Takes it back to where it was. */
    back,
  };
}

/** How far down the box of a list a point of the page is. */
const downBox = (editor: FormContext, { node }: RowList, at: XYPosition) =>
  editor.pointAt(at).y - editor.cornerOf(node).y;

/** The place nearest to a row that the pointer took this far from its own. */
function nearestTo({ heights, from }: MovedRow, by: number) {
  const landsAt = heights.map((_, to) => topsOf(heights, from, to)[from]!);
  const away = landsAt.map((each) => Math.abs(each - landsAt[from]! - by));
  return away.indexOf(Math.min(...away));
}

/** The person's move of a row, from its lift until they put it down or take it back. */
export function useRowMove(
  list: RowList,
  element: Readonly<Ref<HTMLElement | null>>,
  editor: FormContext,
) {
  const moved = shallowRef<MovedRow>();
  /** Where the pointer took the row, from the top of the box, which can move as the person carries it. */
  let held = 0;

  function lift(from: number, at?: XYPosition) {
    if (!editor.carrying.start()) {
      return;
    }
    const heights = heightsIn(element.value!);
    const { id, label } = list.rows[from]!;
    const middle = topsOf(heights, from, from)[from]! + heights[from]! / 2;
    // A press puts down a row that no drag holds with its middle there.
    const { left: x, top: y } = element.value!.getBoundingClientRect();
    held = downBox(editor, list, at ?? { x, y }) + (at === undefined ? middle : 0);
    moved.value = { row: id, label, from, to: from, heights, by: undefined, carried: true };
    editor.say(saysLifted(label, at !== undefined));
  }

  /** Shows the row at another place, and says where that is. */
  function aim(move: MovedRow, before: number) {
    moved.value = move;
    if (move.to !== before) {
      editor.say(saysPlace(move.label, placeOf(list, move)));
    }
  }

  function carry(row: string, at: XYPosition) {
    const move = carriedIn(moved, row);
    if (move === undefined) {
      return;
    }
    const by = downBox(editor, list, at) - held;
    aim({ ...move, by, to: nearestTo(move, by) }, move.to);
    editor.carrying.follow(at, () => carry(row, at));
  }

  function step(by: 1 | -1) {
    const move = moved.value!;
    const to = Math.max(0, Math.min(list.rows.length - 1, move.to + by));
    aim({ ...move, to }, move.to);
    const { left, top } = element.value!.getBoundingClientRect();
    const corner = editor.pointAt({ x: left, y: top });
    editor.show({
      x: corner.x,
      y: corner.y + topsOf(move.heights, move.from, to)[move.from]!,
      width: element.value!.offsetWidth,
      height: move.heights[move.from]!,
    });
  }

  /**
   * Goes on with a row that the person carries through new rows from the app, by the row's id. Where
   * the row is gone, its grip took it back already.
   */
  function goOn() {
    const move = moved.value;
    if (move?.carried !== true) {
      return;
    }
    const from = list.rows.findIndex(({ id }) => id === move.row);
    const heights = heightsIn(element.value!);
    // The pointer keeps its hold of the row, though the row now starts from another place.
    held +=
      topsOf(heights, from, from)[from]! - topsOf(move.heights, move.from, move.from)[move.from]!;
    moved.value = { ...move, from, heights, to: Math.min(move.to, list.rows.length - 1) };
  }
  watch(() => list.rows, goOn, { flush: 'post' });

  const shown = computed(() => moved.value && shownOf(moved.value));
  return {
    /** How far each row draws from its place, and where the slot is, while a row moves. */
    shown,
    /** Lifts it, with the pointer at a point of the page, or with the keys. */
    lift,
    /** Carries it along with the pointer. */
    carry,
    /** Moves it to its next place, or to the one before. */
    step,
    ...useRowEnd(list, editor, moved),
  };
}
