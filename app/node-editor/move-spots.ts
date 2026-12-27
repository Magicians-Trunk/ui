/**
 * The spots where the box on the move can land, one for each place. Several places can put it at one
 * corner, such as the two ways on from a step. Each of those then stands a step to the right of the
 * one before it, clear of every other, so the pointer reaches each, and its slot shows apart. The place that the box has
 * now keeps its own corner, so a drag that ends near its start moves nothing.
 */
import type { Rect, XYPosition } from '@vue-flow/core';
import type { MovePlace } from './types.ts';

/** How far apart the spots at one corner stand, in rem of the network. */
export const TIED_STEP = 3;

/** The least that they stand apart on the screen, in rem, however small the network draws. */
export const TIED_ON_SCREEN = 1.5;

/** How far apart the spots at one corner stand at a zoom, in Vue Flow's pixels. */
export const stepAt = (zoom: number, rem: number) =>
  Math.max(TIED_STEP, TIED_ON_SCREEN / zoom) * rem;

/** A place of the box on the move, and where the editor draws the box there. */
export interface Spot {
  place: MovePlace;
  /** Where the box draws, moved aside. */
  rect: Rect;
  /** How far the box draws to the right of where the layout puts it, in Vue Flow's pixels. */
  aside: number;
}

/**
 * Gives each place its spot. A place that the app refuses stays where the layout puts it, since only
 * the keys go to it.
 *
 * @param drawn - Each place that the editor draws, with where the layout puts the box there.
 * @param step - How far apart the spots at one corner stand (see: `stepAt`).
 */
export function spotsApart(drawn: { place: MovePlace; rect: Rect }[], step: number): Spot[] {
  const taken: XYPosition[] = [];
  const spots = new Map<string, Spot>();
  const nowFirst = drawn.toSorted(
    (one, other) => Number(other.place.now === true) - Number(one.place.now === true),
  );
  for (const { place, rect } of nowFirst) {
    let aside = 0;
    if (place.refused === undefined) {
      const isNear = ({ x, y }: XYPosition) =>
        Math.abs(rect.x + aside - x) < step && Math.abs(rect.y - y) < step;
      while (taken.some(isNear)) {
        aside += step;
      }
      taken.push({ x: rect.x + aside, y: rect.y });
    }
    spots.set(place.id, { place, rect: { ...rect, x: rect.x + aside }, aside });
  }
  return drawn.map(({ place }) => spots.get(place.id)!);
}
