import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import type { Ref } from 'vue';

/** Within this many pixels counts as a fit, for rounding in a zoomed page. */
const SLACK = 1;

/**
 * Whether a tab strip's names show in full. They do while each fits its tab's share of the strip.
 * Once one would not fit, the strip shows its tabs' symbols instead, until it is wide enough again
 * for every name, by its measure the last time they showed. The strip shows new names, and
 * measures them, again.
 */
export function useNamesFit(list: Ref<HTMLElement | null>, names: () => string) {
  const fit = ref(true);
  /** The strip's width every name needs: its widest tab's, for each tab. */
  let needed = 0;

  function measure() {
    const strip = list.value!;
    if (!fit.value) {
      fit.value = strip.clientWidth + SLACK >= needed;
      return;
    }
    const shown = [...strip.querySelectorAll<HTMLElement>('[data-slot=tab-name]')];
    if (!shown.some((name) => name.scrollWidth > name.clientWidth + SLACK)) {
      return;
    }
    const widest = Math.max(
      ...shown.map(
        (name) =>
          name.scrollWidth -
          name.clientWidth +
          name.closest<HTMLElement>('[data-panel-tab]')!.offsetWidth,
      ),
    );
    needed = widest * shown.length;
    fit.value = false;
  }

  let sizes: ResizeObserver | undefined;
  watch(
    list,
    (strip) => {
      sizes?.disconnect();
      if (!strip) {
        return;
      }
      sizes = new ResizeObserver(measure);
      sizes.observe(strip);
    },
    { immediate: true, flush: 'post' },
  );
  watch(names, async () => {
    fit.value = true;
    await nextTick();
    // The strip is gone once its tabs are, when the names changed as they went.
    if (list.value) {
      measure();
    }
  });
  watch(fit, (now) => now && measure(), { flush: 'post' });
  onBeforeUnmount(() => sizes?.disconnect());
  return fit;
}
