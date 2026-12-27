import type { Ref } from 'vue';
import { useOnPage } from './on-page.ts';

/** Within this many pixels counts as a fit, for rounding in a zoomed page. */
export const SLACK = 1;

/**
 * Calls `measure` once a tab strip is on the page, and each time that it changes size. The strip can
 * move to another window, whose own observer then watches it.
 */
export function useStripSize(strip: Ref<HTMLElement | null>, measure: () => void) {
  useOnPage(strip, (page) => {
    const sizes = new page.defaultView!.ResizeObserver(measure);
    sizes.observe(strip.value!);
    return () => sizes.disconnect();
  });
}
