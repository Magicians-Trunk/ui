/**
 * The items that an app draws in a box of MagiciansNodeEditor or MagiciansNodeForms, as each one reads whether the person
 * pressed it and whether it is on the lit path. An element of an item has the item's id as
 * `data-item`, and `data-on` while it is on the path.
 */
import { useNodeId } from '@xyflow/vue';
import { inject } from 'vue';
import { formContextKey } from './editor-context.ts';

/** The items of the box that the component is in. */
export function useNodeItems() {
  const node = useNodeId() ?? '';
  const editor = inject(formContextKey)!;
  return {
    /** Whether a press on an item lights a path, as it does over stages and not on a page of forms. */
    lights: editor.stages,
    /** Whether the person pressed an item. */
    isPressed: (item: string) => editor.isPressed(node, item),
    /** Whether an item is on the lit path. */
    isOn: (item: string) => editor.litItem(node, item),
    /** Lights the path of an item, or puts the light out on a second press. */
    light: (item: string) => editor.light(node, item),
  };
}
