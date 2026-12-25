import { onBeforeUnmount, watch } from 'vue';
import type { Ref } from 'vue';

/** Within this many pixels counts as a fit, for rounding in a zoomed page. */
export const SLACK = 1;

/** Calls `measure` once a tab strip is on the page, and each time that it changes size. */
export function useStripSize(strip: Ref<HTMLElement | null>, measure: () => void) {
  let sizes: ResizeObserver | undefined;
  watch(
    strip,
    (now) => {
      sizes?.disconnect();
      if (!now) {
        return;
      }
      sizes = new ResizeObserver(measure);
      sizes.observe(now);
    },
    { immediate: true, flush: 'post' },
  );
  onBeforeUnmount(() => sizes?.disconnect());
}
