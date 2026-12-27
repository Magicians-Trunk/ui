/**
 * The page that shows an element. The app can draw a tab in a window of its own, and move it from one
 * window to another while it stays mounted. So what hears a page follows the element to the next one.
 */
import { portalTargetInjectionKey } from '@nuxt/ui/composables/usePortal';
import { inject, onBeforeUnmount, watch } from 'vue';
import type { Ref } from 'vue';

/**
 * Runs `hear` with the page that shows `root`, and again as the app moves it to another window. What
 * `hear` gives back lets go of the page, before the next one and as the component goes.
 */
export function useOnPage(
  root: Readonly<Ref<HTMLElement | null | undefined>>,
  hear: (page: Document) => () => void,
) {
  // Where the lists of a tab pop up, which the app changes as it moves the tab to another window.
  const portal = inject(portalTargetInjectionKey, undefined);
  let leave: (() => void) | undefined;
  function stop() {
    leave?.();
    leave = undefined;
  }
  watch(
    [root, () => portal?.value],
    ([element]) => {
      stop();
      if (element) {
        leave = hear(element.ownerDocument);
      }
    },
    { immediate: true, flush: 'post' },
  );
  onBeforeUnmount(stop);
}
