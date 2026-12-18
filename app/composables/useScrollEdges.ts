import { onBeforeUnmount, ref, watch } from 'vue';
import type { Ref } from 'vue';

/** Within this many pixels of an edge counts as at it, for rounding in a zoomed page. */
const SLACK = 1;

/**
 * Whether a row that scrolls across has more past each edge. It reads again as the row scrolls,
 * and as the row or what it holds changes size, so a page can fade the edge where more continues.
 * A scrollbar that the system hides until the person uses it, as on a Mac, would otherwise give no
 * sign of it.
 */
export function useScrollEdges(row: Ref<HTMLElement | undefined>) {
  const before = ref(false);
  const after = ref(false);
  let stop: (() => void) | undefined;
  // The row can come later than the page, as a component's own element does, and a page drawn on
  // the server has none.
  watch(
    row,
    (el) => {
      stop?.();
      if (!el) {
        return;
      }
      const measure = () => {
        before.value = el.scrollLeft > SLACK;
        after.value = el.scrollLeft + el.clientWidth < el.scrollWidth - SLACK;
      };
      el.addEventListener('scroll', measure, { passive: true });
      const sizes = new ResizeObserver(measure);
      sizes.observe(el);
      for (const child of Array.from(el.children)) {
        sizes.observe(child);
      }
      measure();
      stop = () => {
        el.removeEventListener('scroll', measure);
        sizes.disconnect();
      };
    },
    { immediate: true, flush: 'post' },
  );
  onBeforeUnmount(() => stop?.());
  return { before, after };
}

/**
 * The style that fades a row's edges where it has more, as `useScrollEdges` reads them, and none
 * where it has none. The row then leaves its style key out, since Vue's server renderer writes an
 * empty style attribute for a style set to nothing.
 */
export function edgeFade(
  before: boolean,
  after: boolean,
): { maskImage: string; WebkitMaskImage: string } | undefined {
  if (!before && !after) {
    return undefined;
  }
  const start = before ? 'transparent, black 2rem' : 'black';
  const end = after ? 'black calc(100% - 2rem), transparent' : 'black';
  const mask = `linear-gradient(to right, ${start}, ${end})`;
  return { maskImage: mask, WebkitMaskImage: mask };
}
