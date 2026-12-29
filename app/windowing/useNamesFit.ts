import { nextTick, ref, watch } from 'vue';
import type { Ref } from 'vue';
import type { PanelTab } from './panel-tabs.ts';
import { SLACK, useStripSize } from './useStripSize.ts';

/**
 * What the tabs take room for: each one's name and the marks before it, and whether the chosen one
 * has a close button. Which tab is the chosen one changes nothing where each has a button.
 */
const roomOf = (tabs: readonly PanelTab[], active: string | null) =>
  [
    ...tabs.map(({ title, preview, icon }) => [title, preview, icon?.name].join()),
    tabs.some(({ id, closable }) => id === active && closable),
  ].join('\n');

/**
 * Whether a tab strip's names show in full. They do while the tabs, each as wide as its name needs,
 * fit the strip together. In a frame that places the tabs, they do while each name fits its tab's
 * share. Once a name would not fit, the strip shows its tabs' symbols instead, until it is wide
 * enough again for every name, by its measure the last time they showed. The strip shows new names,
 * and measures them, again. It does so too when the chosen tab comes to take more room, or less.
 */
export function useNamesFit(
  list: Ref<HTMLElement | null>,
  tabs: () => readonly PanelTab[],
  active: () => string | null,
) {
  const fit = ref(true);
  /** The strip's width that every name needs. */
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
    const widths = shown.map(
      (name) =>
        name.scrollWidth -
        name.clientWidth +
        name.closest<HTMLElement>('[data-panel-tab]')!.offsetWidth,
    );
    needed = tabs().some(({ place }) => place)
      ? Math.max(...widths) * widths.length
      : widths.reduce((sum, width) => sum + width, 0);
    fit.value = false;
  }

  useStripSize(list, measure);
  watch(
    () => roomOf(tabs(), active()),
    async () => {
      fit.value = true;
      await nextTick();
      // The strip is gone once its tabs are, when the names changed as they went.
      if (list.value) {
        measure();
      }
    },
  );
  watch(fit, (now) => now && measure(), { flush: 'post' });
  return fit;
}
