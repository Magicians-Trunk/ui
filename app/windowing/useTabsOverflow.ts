import { ref, watch } from 'vue';
import type { Ref } from 'vue';
import type { PanelTab } from './panel-tabs.ts';
import { tabCell } from './tab-cell.ts';
import { SLACK, useStripSize } from './useStripSize.ts';

/** What a tab strip's overflow reads. */
export interface OverflowOptions {
  /** The strip, which scrolls sideways once its tabs do not fit. */
  strip: Ref<HTMLElement | null>;
  /** What holds the button of the list of tabs, while the button shows. */
  button: Ref<HTMLElement | null>;
  /** The tabs of the strip. */
  tabs: () => readonly PanelTab[];
  /** The panel of the tab that shows, or null when none does. */
  active: () => string | null;
  /** Hears of each scroll that brings a tab into sight. */
  scrolled: () => void;
}

/**
 * How many pixels past a fit the tabs are when the button comes, and when it goes. A zoomed page can
 * draw the bar a part of a pixel wider with the button than without it, so the two lie apart.
 */
const COMES = 0.75;
const GOES = 0.25;

/**
 * Whether a tab strip has more tabs than fit, and a scroll that brings a tab into sight. The room
 * that the list's own button takes counts as the strip's, so a bar with the button is measured as it
 * is without it. The tab that shows comes into sight by itself, when it changes and when the strip
 * changes size.
 */
export function useTabsOverflow({ strip, button, tabs, active, scrolled }: OverflowOptions) {
  const overflows = ref(false);

  function measure() {
    const { left, right } = strip.value!.getBoundingClientRect();
    // The button lies over the strip's end a little, so the room ends where the button does.
    const room = (button.value?.getBoundingClientRect().right ?? right) - left;
    const past = strip.value!.scrollWidth - room - SLACK;
    overflows.value = past > (overflows.value ? GOES : COMES);
  }

  /** Scrolls the strip as little as it takes to show the whole of a tab. */
  function scrollTo(panel: string | null) {
    const list = strip.value!;
    const tab = panel === null ? null : tabCell(list, panel);
    if (!tab) {
      return;
    }
    const end = tab.offsetLeft + tab.offsetWidth;
    if (tab.offsetLeft < list.scrollLeft) {
      list.scrollLeft = tab.offsetLeft;
      scrolled();
    } else if (end > list.scrollLeft + list.clientWidth) {
      list.scrollLeft = end - list.clientWidth;
      scrolled();
    }
  }

  useStripSize(strip, () => {
    measure();
    scrollTo(active());
  });
  watch(tabs, measure, { flush: 'post' });
  watch([active, overflows], () => scrollTo(active()), { flush: 'post' });
  return {
    overflows,
    /** Scrolls the strip as little as it takes to show the whole of a tab. */
    scrollTo,
  };
}
