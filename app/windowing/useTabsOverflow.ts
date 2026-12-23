import { ref, watch } from 'vue';
import type { Ref } from 'vue';
import type { PanelTab } from './panel-tabs.ts';
import { SLACK, useStripSize } from './useStripSize.ts';

/** What a tab strip's overflow reads. */
export interface OverflowOptions {
  /** The strip, which scrolls sideways once its tabs do not fit. */
  strip: Ref<HTMLElement | null>;
  /** What holds the button of the list of tabs, while the button shows. */
  button: Ref<HTMLElement | null>;
  tabs: () => readonly PanelTab[];
  active: () => string | null;
}

/**
 * Whether a tab strip has more tabs than fit, and a scroll that brings a tab into sight. The room
 * that the list's own button takes counts as the strip's, so the button never keeps itself there.
 * The tab that shows comes into sight by itself, when it changes and when the button takes room.
 */
export function useTabsOverflow({ strip, button, tabs, active }: OverflowOptions) {
  const overflows = ref(false);

  function measure() {
    const { clientWidth, scrollWidth } = strip.value!;
    overflows.value = scrollWidth > clientWidth + (button.value?.offsetWidth ?? 0) + SLACK;
  }

  /** Scrolls the strip as little as it takes to show the whole of a tab. */
  function scrollTo(panel: string | null) {
    const list = strip.value!;
    const tab = list.querySelector<HTMLElement>(`[data-panel-tab="${panel}"]`);
    if (!tab) {
      return;
    }
    const end = tab.offsetLeft + tab.offsetWidth;
    if (tab.offsetLeft < list.scrollLeft) {
      list.scrollLeft = tab.offsetLeft;
    } else if (end > list.scrollLeft + list.clientWidth) {
      list.scrollLeft = end - list.clientWidth;
    }
  }

  useStripSize(strip, measure);
  watch(tabs, measure, { flush: 'post' });
  watch([active, overflows], () => scrollTo(active()), { flush: 'post' });
  return { overflows, scrollTo };
}
