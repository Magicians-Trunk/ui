import { computed, ref } from 'vue';
import type { Ref } from 'vue';
import { remIn } from '../theme/rem.ts';
import { useStripSize } from '../windowing/useStripSize.ts';
import { TOOL_GAP, TOOL_SIZE } from './tool-look.ts';

/**
 * How many of a bar's icon controls show in its one row. The rest are in the More menu at its end
 * (`MagiciansToolMore`). Each control takes its size and a gap before it, and More takes the same.
 *
 * @param bar - The bar.
 * @param count - How many icon controls the bar has.
 * @param others - The least width, in rem, of all else in the row, its padding included.
 */
export function useToolsFit(bar: Ref<HTMLElement | null>, count: () => number, others: number) {
  /** The bar's width in rem. None before it is measured, or while the page does not show it. */
  const width = ref(0);
  useStripSize(bar, () => {
    const { clientWidth, ownerDocument } = bar.value!;
    width.value = clientWidth / remIn(ownerDocument);
  });
  return computed(() => {
    const fit = Math.floor((width.value - others) / (TOOL_SIZE + TOOL_GAP));
    return width.value === 0 || fit >= count() ? count() : Math.max(0, fit - 1);
  });
}
