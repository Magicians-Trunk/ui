/** Whether a box of the network is in the pane, or near it. */
import { useVueFlow } from '@vue-flow/core';
import type { ViewportTransform } from '@vue-flow/core';
import type { Ref } from 'vue';
import { FAR_ZOOM } from './stage-layout.ts';

/** How far past each edge of the pane a box still counts as in view, as a share of the pane. */
const NEAR = 0.5;

/** Whether the stretch from `start` meets a pane this long, or the room beside it that is near. */
const meets = (start: number, length: number, pane: number) =>
  start <= pane * (1 + NEAR) && start + length >= -pane * NEAR;

/**
 * Says of a box, by its node, whether it is in the pane, or near enough to come into it soon, at one
 * of the places that `ends` gives. In a glide these are its two ends, so a box that it passes stays
 * as it is. A place that shows only the titles of the stages has no box in view.
 */
export function useBoxesInView(
  props: { stages: boolean },
  ends: Readonly<Ref<ViewportTransform[]>>,
): (node: string) => boolean {
  const { dimensions, findNode } = useVueFlow();
  return (node) => {
    const box = findNode(node);
    if (box === undefined) {
      return true;
    }
    const { computedPosition: at, dimensions: size } = box;
    return ends.value.some(
      ({ x, y, zoom }) =>
        !(props.stages && zoom < FAR_ZOOM) &&
        meets(at.x * zoom + x, size.width * zoom, dimensions.value.width) &&
        meets(at.y * zoom + y, size.height * zoom, dimensions.value.height),
    );
  };
}
