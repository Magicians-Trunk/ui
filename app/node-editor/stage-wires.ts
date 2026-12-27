/**
 * The way of a wire from one stage to another, where the stages run from top to bottom. It leaves the
 * left edge of its box, and runs down the free channel at the left of the box's column. That is the
 * margin of the stage's frame for the first column, and the gap between two columns for a later one.
 * It crosses to the side in the space between two stages, clear of the fat arrow. Past a stage in
 * between, it runs in the left margin of the frame. So it passes behind no box.
 */
import type { Rect, XYPosition } from '@vue-flow/core';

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
