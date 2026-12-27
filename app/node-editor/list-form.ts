/**
 * The list form of the network, which a CSS container query shows below the width the parent
 * gives, in rem. CSS swaps the forms, so the server draws the right one and a change of text size
 * swaps them again. The editor watches the list only to hear when they swap, so it can fit the
 * network and keep the person's focus on the same node.
 */
import { shallowRef } from 'vue';
import type { Ref } from 'vue';
import { useOnPage } from '../windowing/on-page.ts';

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
  useOnPage(list, (page) => {
    const element = list.value!;
    const measure = () => (shown.value = element.clientWidth > 0 ? 'list' : 'network');
    const sizes = new page.defaultView!.ResizeObserver(measure);
    sizes.observe(element);
    measure();
    return () => {
      sizes.disconnect();
      shown.value = undefined;
    };
  });
  return shown;
}
