/**
 * The list form of the network, which a CSS container query shows below the width the parent
 * gives, in rem. CSS swaps the forms, so the server draws the right one and a change of text size
 * swaps them again. The editor watches the list only to hear when they swap, so it can fit the
 * network and keep the person's focus on the same node.
 */
import { onBeforeUnmount, shallowRef, watch } from 'vue';
import type { Ref } from 'vue';

/** The two forms the network shows in. */
export type EditorForm = 'network' | 'list';

/** The container query that hides the network below `rem` and the list from `rem` up. */
export function listFormStyle(container: string, rem: number): string {
  const form = (shown: EditorForm) => `[data-editor-form="${container}-${shown}"]`;
  return [
    `@container ${container} (width < ${rem}rem) { ${form('network')} { display: none; } }`,
    `@container ${container} (width >= ${rem}rem) { ${form('list')} { display: none; } }`,
  ].join('\n');
}

/** Which form shows, as the list's size says: none before the list is drawn, or with no list. */
export function useShownForm(list: Readonly<Ref<HTMLElement | null | undefined>>) {
  const shown = shallowRef<EditorForm>();
  let stop: (() => void) | undefined;
  watch(
    list,
    (el) => {
      stop?.();
      stop = undefined;
      if (!el) {
        shown.value = undefined;
        return;
      }
      const measure = () => (shown.value = el.clientWidth > 0 ? 'list' : 'network');
      const sizes = new ResizeObserver(measure);
      sizes.observe(el);
      measure();
      stop = () => sizes.disconnect();
    },
    { immediate: true, flush: 'post' },
  );
  onBeforeUnmount(() => stop?.());
  return shown;
}
