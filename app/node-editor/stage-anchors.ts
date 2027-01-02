/**
 * The places that a view of a network of stages goes by: the stage in its middle, and the top of a
 * stage or a box in both layouts.
 */
import type { Dimensions, Rect, ViewportTransform, XYPosition } from '@vue-flow/core';
import type { Anchor } from './glide.ts';
import { AXES, FAR_ZOOM } from './stage-layout.ts';
import type { StageRects } from './stage-layout.ts';
import type { NetworkDirection } from './types.ts';

/** The stages and the boxes, as they lie from near and from far. */
export interface Layouts {
  near: StageRects;
  far: StageRects;
}

/** The place in their order of the stage nearest to the middle of the view, or -1 for no stages. */
export function middleStage(
  viewport: ViewportTransform,
  pane: Dimensions,
  stages: Rect[],
  direction: NetworkDirection,
): number {
  const { along, length } = AXES[direction];
  const middle = (pane[length] / 2 - viewport[along]) / viewport.zoom;
  const away = stages.map((each) =>
    Math.max(each[along] - middle, middle - each[along] - each[length], 0),
  );
  return away.indexOf(Math.min(...away));
}

/** The layout that shows at the zoom of a view. */
export const lookOf = ({ zoom }: ViewportTransform): keyof Layouts =>
  zoom < FAR_ZOOM ? 'far' : 'near';

/** Where a box or a frame sits, or nothing where the layout draws neither. */
export const placeIn = ({ boxes, frames }: StageRects, id: string): Rect | undefined =>
  boxes.get(id) ?? frames.get(id);

/** The place in their order of the stage that holds a box or a frame, or -1 where none draws it. */
export function stageOf(rects: StageRects, box: string | undefined): number {
  const { stages } = rects;
  const at = placeIn(rects, box ?? '');
  return at === undefined
    ? -1
    : stages.findIndex(
        ({ x, y, width, height }) =>
          at.x >= x && at.x < x + width && at.y >= y && at.y < y + height,
      );
}

/** The middle of the top edge of a stage, a box or a frame. */
const topMiddle = ({ x, y, width }: Rect): XYPosition => ({ x: x + width / 2, y });

/** The top of the stage at a place in their order, in both layouts. */
export const anchorOfStage = (place: number, { near, far }: Layouts): Anchor => ({
  near: topMiddle(near.stages[place]!),
  far: topMiddle(far.stages[place]!),
});

/** The top of a box or a frame in both layouts. */
export const anchorOf = (box: string, { near, far }: Layouts): Anchor => ({
  near: topMiddle(placeIn(near, box)!),
  far: topMiddle(placeIn(far, box)!),
});
