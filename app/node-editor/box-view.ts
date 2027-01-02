/** How the view of a network of stages goes to one box, and keeps it whole. */
import { storeToRefs, useVueFlowStore } from '@xyflow/vue';
import type { Dimensions, Rect, Viewport } from '@xyflow/vue';
import { watch } from 'vue';
import type { Ref } from 'vue';
import { isSame } from '../jsonforms/row.ts';
import type { Glide } from './glide.ts';
import { useFocusedForm } from './pane-fit.ts';
import type { InHand } from './pane-fit.ts';
import { FAR_ZOOM } from './stage-layout.ts';
import { anchorOf, placeIn } from './stage-anchors.ts';
import type { Layouts } from './stage-anchors.ts';
import type { WireEnd } from './types.ts';

/** What the person chose, and what they have in hand. */
export interface InUse extends InHand {
  selected: Readonly<Ref<string | undefined>>;
  /** The end of the wire that they draw. */
  wireFrom: Readonly<Ref<WireEnd | undefined>>;
}

/** Whether a box is the one chosen, while the person carries nothing. */
const isInUse = (box: string, { selected, wireFrom, placed, carrying }: InUse) =>
  selected.value === box &&
  wireFrom.value === undefined &&
  placed.value === undefined &&
  !carrying.isBusy();

/** Whether a stretch is whole in a pane this long, or starts in it where it is longer than the pane. */
const showsIn = (start: number, length: number, pane: number) =>
  start >= 0 && (length > pane ? start < pane : start + length <= pane);

/** Whether a box is whole in the pane at a viewport, or its top is where it is too tall for that. */
const isInPane = (
  { x, y, width, height }: Rect,
  { x: left, y: top, zoom }: Viewport,
  pane: Dimensions,
) =>
  zoom >= FAR_ZOOM &&
  showsIn(x * zoom + left, width * zoom, pane.width) &&
  showsIn(y * zoom + top, height * zoom, pane.height);

/**
 * Shows a box of a network of stages, and keeps it whole while the pane gets smaller.
 * It follows only the box that the person chose, and nothing moves under a drag.
 */
export function useBoxView(
  layouts: Readonly<Ref<Layouts>>,
  measured: Readonly<Ref<boolean>>,
  topIn: (box: Rect) => Viewport,
  went: (box: string) => void,
  glide: Glide,
  use: () => InUse,
) {
  const { dimensions } = storeToRefs(useVueFlowStore());
  const formBox = useFocusedForm();
  /** The box that the view last went to, and where that was. */
  let last: { box: string; place: Viewport } | undefined;

  /**
   * Shows a whole box or a whole frame, as `wholeOf` gives it. A box that has gone moves nothing. The view
   * glides there with `glides`, but not as the network opens.
   */
  function showBox(box: string, glides: boolean) {
    const opens = !measured.value;
    if (opens) {
      // The view of every stage comes once each box has a size, so the box shows again after it.
      watch(measured, () => showBox(box, false), { flush: 'post', once: true });
    }
    const rect = placeIn(layouts.value.near, box);
    if (rect === undefined) {
      return;
    }
    if (glides && !opens) {
      glide.to(topIn(rect), anchorOf(box, layouts.value));
    } else {
      glide.jump(topIn(rect));
    }
    last = { box, place: glide.headed.value };
    went(box);
  }
  // What the app opens beside the network, such as the words of a lit path, takes room from the pane.
  watch(
    () => dimensions.value.height,
    (height, before) => {
      const stays = last !== undefined && isSame(last.place, glide.headed.value);
      if (stays && height < before && isInUse(last!.box, use()) && formBox() === undefined) {
        showBox(last!.box, true);
      }
    },
  );

  /** Glides to a box or a frame that is out of the pane, and moves nothing for one that shows at a size to read. */
  function revealBox(box: string) {
    const rect = placeIn(layouts.value.near, box);
    if (rect !== undefined && !isInPane(rect, glide.headed.value, dimensions.value)) {
      showBox(box, true);
    }
  }

  return {
    /** Shows a whole box, or the top of one too tall for the pane. */
    showBox,
    /** Glides to a box that is out of the pane. One that shows moves nothing. */
    revealBox,
  };
}
