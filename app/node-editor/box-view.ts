/** How the view of a network of stages goes to one box, and keeps it whole. */
import { useVueFlow } from '@vue-flow/core';
import type { Rect, ViewportTransform } from '@vue-flow/core';
import { watch } from 'vue';
import type { Ref } from 'vue';
import { isSame } from '../jsonforms/row.ts';
import type { Glide } from './glide.ts';
import { useFocusedForm } from './pane-fit.ts';
import type { InHand } from './pane-fit.ts';
import { anchorOf } from './stage-anchors.ts';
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

/**
 * Shows a box of a network of stages, and keeps it whole while the pane gets smaller.
 * It follows only the box that the person chose, and nothing moves under a drag.
 */
export function useBoxView(
  layouts: Readonly<Ref<Layouts>>,
  measured: Readonly<Ref<boolean>>,
  topIn: (box: Rect) => ViewportTransform,
  went: (box: string) => void,
  glide: Glide,
  use: () => InUse,
) {
  const { dimensions } = useVueFlow();
  const formBox = useFocusedForm();
  /** The box that the view last went to, and where that was. */
  let last: { box: string; place: ViewportTransform } | undefined;

  /**
   * Shows a whole box, as `wholeOf` gives it. A box that has gone moves nothing. The view
   * glides there with `glides`, but not as the network opens.
   */
  function showBox(box: string, glides: boolean) {
    const opens = !measured.value;
    if (opens) {
      // The view of every stage comes once each box has a size, so the box shows again after it.
      watch(measured, () => showBox(box, false), { flush: 'post', once: true });
    }
    const rect = layouts.value.near.boxes.get(box);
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

  return showBox;
}
