import { nextTick, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { remIn } from '../theme/rem.ts';
import type { PanelTab, PinnedSize } from './panel-tabs.ts';
import { metrics } from './sizes.ts';
import { tabCell } from './tab-cell.ts';
import { SLACK, useStripSize } from './useStripSize.ts';

/**
 * What the tabs take room for: each one's name, or a skeleton while it loads, and the marks before it,
 * and which one is the chosen one, whose close button takes room beside its name.
 */
const roomOf = (tabs: readonly PanelTab[], active: string | null) =>
  [
    ...tabs.map(({ title, loading, preview, pinned, icon }) =>
      [title, loading, preview, pinned, icon?.name].join(),
    ),
    active,
  ].join('\n');

/** Whether a tab keeps a size of its own, as a pinned tab can, whatever its name needs. */
const hasOwnSize = ({ pinned }: PanelTab, size: PinnedSize) => pinned === true && size !== 'normal';

/** The sum of some widths. */
const total = (all: readonly number[]) => all.reduce((sum, width) => sum + width, 0);

/**
 * Whether a tab strip's names show in full, but for those of the tabs with no symbol, which always
 * show their names. They do while the tabs, each as wide as its name needs, fit the strip together.
 * In a frame that places the tabs, they do while each name fits its tab's share. Once a name would
 * not fit, the strip shows the symbols of its tabs instead, until it is wide enough again for every
 * name, by its measure the last time they showed. A name longer than a tab's most width is cut there in
 * a strip of any width, which is no lack of room. The strip shows new names, and measures them,
 * again. It does so too when another tab becomes the chosen one. Pinned tabs of a size of their own keep
 * it, whatever their names need.
 */
export function useNamesFit(
  list: Ref<HTMLElement | null>,
  tabs: () => readonly PanelTab[],
  active: () => string | null,
  pinnedSize: () => PinnedSize = () => 'normal',
) {
  const fit = ref(true);
  /** The strip's width that every name needs. */
  let needed = 0;

  function measure() {
    const strip = list.value!;
    const page = strip.ownerDocument;
    // A window that closes takes its page's sizes with it.
    if (page.defaultView === null) {
      return;
    }
    if (!fit.value) {
      fit.value = strip.clientWidth + SLACK >= needed;
      return;
    }
    const most = metrics.maxTab * remIn(page);
    const kept = tabs().filter((tab) => hasOwnSize(tab, pinnedSize()));
    const sharing = tabs().filter((tab) => !hasOwnSize(tab, pinnedSize()));
    const shown = sharing.map(({ id, symbol }) => {
      const cell = tabCell(strip, id)!;
      const name = cell.querySelector<HTMLElement>('[data-slot=tab-name]');
      // A tab that loads draws a skeleton in place of its name, which nothing cuts.
      const past = name ? name.scrollWidth - name.clientWidth : 0;
      // A tab never needs more than its most width. A wider strip shows no more of a name cut there.
      const width = Math.min(cell.offsetWidth + past, most);
      const isShort = cell.offsetWidth + SLACK < most;
      return { isCut: symbol !== undefined && past > SLACK && isShort, width };
    });
    if (!shown.some(({ isCut }) => isCut)) {
      return;
    }
    const widths = shown.map(({ width }) => width);
    needed =
      total(kept.map(({ id }) => tabCell(strip, id)!.offsetWidth)) +
      (tabs().some(({ place }) => place) ? Math.max(...widths) * widths.length : total(widths));
    fit.value = false;
  }

  useStripSize(list, measure);
  watch(
    () => [pinnedSize(), roomOf(tabs(), active())].join('\n'),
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
