import { firstLevel, isLevel, levelAttribute } from './levels.ts';
import type { Level } from './levels.ts';
import { onBeforeUnmount, onMounted, ref } from 'vue';

/**
 * The presentation the shell gives this page, as it changes. The shell sets it on the page's root
 * element: the app's frame for each panel, or `useScreenLevel` in a plain browser. Until the page
 * is in the browser, and on a page the shell has not reached, it is the first level.
 */
export function usePresentation() {
  const presentation = ref<Level>(firstLevel);
  const read = () => {
    const shown = document.documentElement.getAttribute(levelAttribute) ?? '';
    presentation.value = isLevel(shown) ? shown : firstLevel;
  };
  let watching: MutationObserver | undefined;
  onMounted(() => {
    read();
    watching = new MutationObserver(read);
    watching.observe(document.documentElement, { attributeFilter: [levelAttribute] });
  });
  onBeforeUnmount(() => watching?.disconnect());
  return presentation;
}
