import { watch } from 'vue';
import type { Ref } from 'vue';
import { remIn } from '../theme/rem.ts';
import { metrics } from './sizes.ts';

/** Where the pointer pressed a tab bar, and whether the bar scrolled under it since. */
interface Press {
  x: number;
  y: number;
  scrolled: boolean;
}

/**
 * Whether a tab bar scrolled under the pointer since its last press, and the pointer has not moved
 * on. A press on a tab that the bar cuts off scrolls the whole tab into sight, which can put its
 * close button under the pointer. The next click there then belongs to the press on the tab. The
 * pointer moves on past `carryAfter`, as a press that carries a tab does.
 */
export function useScrolledPress(strip: Ref<HTMLElement | null>) {
  let press: Press | undefined;

  const isAt = ({ clientX, clientY }: PointerEvent) =>
    press !== undefined &&
    Math.hypot(clientX - press.x, clientY - press.y) <
      metrics.carryAfter * remIn(strip.value!.ownerDocument);

  function pressed(event: PointerEvent) {
    if (!isAt(event)) {
      press = { x: event.clientX, y: event.clientY, scrolled: false };
    }
  }
  function moved(event: PointerEvent) {
    if (!isAt(event)) {
      press = undefined;
    }
  }
  // Vue marks an event at its first listener, and a tab drawn in that same millisecond then misses
  // it. So the bar hears of a press outside Vue, before its tabs do.
  watch(
    strip,
    (now) => {
      now?.addEventListener('pointerdown', pressed, true);
      now?.addEventListener('pointermove', moved, true);
    },
    { immediate: true, flush: 'post' },
  );

  return {
    /** Says that the bar scrolled. */
    scrolled() {
      if (press) {
        press.scrolled = true;
      }
    },
    /** Whether a click now belongs to a press that scrolled the bar. */
    isUnder: () => press?.scrolled === true,
  };
}
