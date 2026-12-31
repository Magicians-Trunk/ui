/**
 * The way of a wire from one stage to another, where the stages run from top to bottom. It leaves the
 * left edge of its box, and runs down the free channel at the left of the box's column. That is the
 * margin of the stage's frame for the first column, and the gap between two columns for a later one.
 * It crosses to the side in the space between two stages, clear of the fat arrow. Past a stage in
 * between, it runs in the left margin of the frame. So it passes behind no box.
 */
import { Position } from '@vue-flow/core';
import type { Node, Rect, XYPosition } from '@vue-flow/core';
import type { LaidOutNetwork, PlacedNode } from './expand.ts';

/** How far a wire that crosses between two stages runs from a frame, as a share of the space there. */
export const CROSSING = 0.064;

/** The room that the ways of the wires go by, in pixels. */
export interface WireRoom {
  /** Between a frame's edge and its boxes. */
  pad: number;
  /** Between two columns. */
  columns: number;
  /** Between two stages. */
  stages: number;
  /** How far a wire in the margin of a stage runs from the edge of its frame. */
  margin: number;
}

/** The boxes and the frames of a layout, from its own corner. */
export interface WirePlaces {
  /** Where each box and each frame sits. */
  rects: Map<string, Rect>;
  /** The frame that holds a box or a frame, or none for a stage. */
  holderOf: (id: string) => string | undefined;
}

/** How far two places can differ, in pixels, and still be one. */
const SAME = 1;

const bottomOf = ({ y, height }: Rect) => y + height;

/**
 * The way from the left edge of a box, at a height, to the channel of its stage. A box in a later
 * column of a frame inside the stage first leaves that frame, under it or over it.
 */
function toChannel(
  id: string,
  y: number,
  leavesUnder: boolean,
  { rects, holderOf }: WirePlaces,
  room: WireRoom,
): { points: XYPosition[]; stage: Rect } {
  const box = rects.get(id)!;
  const holder = holderOf(id)!;
  const frame = rects.get(holder)!;
  const isFirst = box.x - frame.x - room.pad < SAME;
  const beside = box.x - room.columns / 2;
  if (holderOf(holder) === undefined) {
    return { points: [{ x: isFirst ? frame.x + room.margin : beside, y }], stage: frame };
  }
  if (isFirst) {
    return toChannel(holder, y, leavesUnder, { rects, holderOf }, room);
  }
  const past = leavesUnder ? bottomOf(frame) + room.margin : frame.y - room.margin;
  const { points, stage } = toChannel(holder, past, leavesUnder, { rects, holderOf }, room);
  return { points: [{ x: beside, y }, { x: beside, y: past }, ...points], stage };
}

/**
 * The points of a wire to a box in the next column of its own frame: out of the right edge, along the gap
 * between the two columns, and into the left edge. So it passes behind no box of either column.
 *
 * @param columns - The room between two columns, in pixels.
 */
function besideWay(from: Rect, to: Rect, columns: number): XYPosition[] {
  const start = from.y + from.height / 2;
  const end = to.y + to.height / 2;
  const gap = to.x - columns / 2;
  return [
    { x: from.x + from.width, y: start },
    { x: gap, y: start },
    { x: gap, y: end },
    { x: to.x, y: end },
  ];
}

/**
 * Whether a wire in a frame goes to another column from a box that also has one down its own column. Its
 * port is then under the box, and a curve from there runs behind the boxes of the column. A wire can
 * outlast a box that the app takes out, and then has no way to go.
 */
const turnsAside = (from: Node<PlacedNode> | undefined, to: Node<PlacedNode> | undefined) =>
  from?.sourcePosition === Position.Bottom && to?.targetPosition === Position.Left;

/**
 * Leads each wire of a layout that turns aside through the gap between its two columns.
 *
 * @param rects - Where each box and each frame of the layout sits.
 * @param columns - The room between two columns, in pixels.
 */
export function leadAside(laid: LaidOutNetwork, rects: Map<string, Rect>, columns: number) {
  const every = new Map(laid.nodes.map((node) => [node.id, node]));
  laid.edges = laid.edges.map((edge) =>
    turnsAside(every.get(edge.source), every.get(edge.target))
      ? {
          ...edge,
          data: {
            ...edge.data,
            way: besideWay(rects.get(edge.source)!, rects.get(edge.target)!, columns),
          },
        }
      : edge,
  );
}

/** The points of a wire from one stage to another, from the left edge of a box to that of the next. */
export function wireWay(
  from: string,
  to: string,
  places: WirePlaces,
  room: WireRoom,
): XYPosition[] {
  const [start, end] = [from, to].map((id) => {
    const { x, y, height } = places.rects.get(id)!;
    return { x, y: y + height / 2 };
  });
  const out = toChannel(from, start!.y, true, places, room);
  const into = toChannel(to, end!.y, false, places, room);
  const under = bottomOf(out.stage) + room.stages * CROSSING;
  const over = into.stage.y - room.stages * CROSSING;
  const isNext = Math.abs(into.stage.y - bottomOf(out.stage) - room.stages) < SAME;
  const margin = into.stage.x + room.margin;
  const crossing = isNext
    ? [{ x: into.points.at(-1)!.x, y: under }]
    : [
        { x: margin, y: under },
        { x: margin, y: over },
        { x: into.points.at(-1)!.x, y: over },
      ];
  return [
    start!,
    ...out.points,
    { x: out.points.at(-1)!.x, y: under },
    ...crossing,
    ...into.points.toReversed(),
    end!,
  ];
}
