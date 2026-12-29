import { computed, ref } from 'vue';
import type { Ref } from 'vue';
import { remIn } from '../theme/rem.ts';
import { useStripSize } from '../windowing/useStripSize.ts';
import { TOOL_GAP, TOOL_SIZE } from './tool-look.ts';

/** What controls take of a row, in rem, each with a gap. */
const roomOf = (widths: readonly number[]) =>
  widths.reduce((room, width) => room + width + TOOL_GAP, 0);

/**
 * How many of a bar's controls show in its one row, from its start. The rest are in the More menu at
 * its end (`MagiciansToolMore`), which takes the size of an icon control and a gap before it.
 *
 * @param bar - The bar.
 * @param widths - The least width of each of the bar's controls, in rem, in their order.
 * @param others - The width, in rem, of all else in the row, its padding included.
 */
export function useToolsFit(
  bar: Ref<HTMLElement | null>,
  widths: () => readonly number[],
  others: number,
) {
  /** The bar's width in rem. None before it is measured, or while the page does not show it. */
  const width = ref(0);
  useStripSize(bar, () => {
    const { clientWidth, ownerDocument } = bar.value!;
    width.value = clientWidth / remIn(ownerDocument);
  });
  return computed(() => {
    const all = widths();
    const room = width.value - others;
    if (width.value === 0 || roomOf(all) <= room) {
      return all.length;
    }
    return all.findIndex((_, at) => roomOf([...all.slice(0, at + 1), TOOL_SIZE]) > room);
  });
}
