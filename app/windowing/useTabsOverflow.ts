import { ref, watch } from 'vue';
import type { Ref } from 'vue';
import type { PanelTab } from './panel-tabs.ts';
import { metrics } from './sizes.ts';
import { remIn } from '../theme/rem.ts';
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
 * changes size. The pinned tabs beside others stay in sight while the strip has room for them and for
 * one more tab, and the others scroll under them.
 */
export function useTabsOverflow({ strip, button, tabs, active, scrolled }: OverflowOptions) {
  const overflows = ref(false);
  /** Whether the pinned tabs stay in sight as the others scroll. */
  const sticks = ref(true);

  /** The pinned tabs that stand beside others, and how far they reach from their own start. */
  function pinned() {
    const holder = strip.value!.querySelector<HTMLElement>('[data-slot=pinned-tabs]');
    const last = holder?.querySelector<HTMLElement>(':scope > :last-child');
    return { holder, reach: last ? last.offsetLeft + last.offsetWidth : 0 };
  }

  function measure() {
    const page = strip.value!.ownerDocument;
    // A window that closes takes its page's sizes with it.
    if (page.defaultView === null) {
      return;
    }
    const { left, right } = strip.value!.getBoundingClientRect();
    // The button lies over the strip's end a little, so the room ends where the button does.
    const room = (button.value?.getBoundingClientRect().right ?? right) - left;
    const past = strip.value!.scrollWidth - room - SLACK;
    overflows.value = past > (overflows.value ? GOES : COMES);
    const least = metrics.minNamedTab * remIn(page);
    sticks.value = pinned().reach + least <= strip.value!.clientWidth;
  }

  /** Scrolls the strip as little as it takes to show the whole of a tab. */
  function scrollTo(panel: string | null) {
    const list = strip.value!;
    const tab = panel === null ? null : tabCell(list, panel);
    if (!tab) {
      return;
    }
    const { holder, reach } = pinned();
    const isHeld = holder?.contains(tab) === true;
    if (isHeld && sticks.value) {
      return;
    }
    const start = tab.offsetLeft + (isHeld ? holder.offsetLeft : 0);
    const end = start + tab.offsetWidth;
    /** The room that the pinned tabs cover at the strip's start. */
    const covered = sticks.value ? reach : 0;
    if (start < list.scrollLeft + covered) {
      list.scrollLeft = start - covered;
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
    /** Whether the pinned tabs stay in sight as the others scroll. */
    sticks,
    /** Scrolls the strip as little as it takes to show the whole of a tab. */
    scrollTo,
  };
}
