/** The columns that the boxes of a frame stand in, and the wires between them. */
import { Position } from '@vue-flow/core';
import type { Rect } from '@vue-flow/core';
import type { EditorNode, EditorWire } from './types.ts';

/** The nodes of a frame in its columns, from left to right. */
export function columnsOf(nodes: EditorNode[]): EditorNode[][] {
  const columns = new Map<number, EditorNode[]>();
  for (const node of nodes) {
    const at = node.column ?? 0;
    columns.set(at, [...(columns.get(at) ?? []), node]);
  }
  return [...columns].toSorted(([one], [other]) => one - other).map(([, column]) => column);
}

/**
 * The sides that a frame's wires use: the bottom of a box and the top of the next where they stand
 * in one column, and the right and the left where they don't.
 */
export function sidesIn(wires: EditorWire[], nodes: EditorNode[], stacked: boolean) {
  const column = new Map(nodes.map((node) => [node.id, stacked ? 0 : (node.column ?? 0)]));
  const down = wires.filter(({ from, to }) => column.get(from.node) === column.get(to.node));
  const above = new Set(down.map(({ from }) => from.node));
  const below = new Set(down.map(({ to }) => to.node));
  return (id: string) => ({
    input: below.has(id) ? Position.Top : Position.Left,
    output: above.has(id) ? Position.Bottom : Position.Right,
  });
}

/**
 * The wires of a frame that no box covers. Where the boxes stack, a wire past the next box shows only
 * its arrow, which reads as a wire from the box above it.
 */
export function uncovered(
  wires: EditorWire[],
  places: ReadonlyMap<string, Rect>,
  stacked: boolean,
) {
  if (!stacked) {
    return wires;
  }
  // The places are in the order of the stack.
  const order = [...places.keys()];
  return wires.filter(
    ({ from, to }) => Math.abs(order.indexOf(from.node) - order.indexOf(to.node)) === 1,
  );
}
