/** The changes that a person makes in the forms of nodes, as the component sends them to its parent. */
import type { FormContext } from './editor-context.ts';
import { holds } from './network.ts';
import type { EditorNode } from './types.ts';

/**
 * How a component tells its parent of a change in a form.
 *
 * @public
 */
export interface FormEmit {
  (event: 'setting', node: string, name: string, value: unknown): void;
  (event: 'rowSetting', node: string, row: string, name: string, value: unknown): void;
  (event: 'bypassRow', node: string, row: string, bypassed: boolean): void;
  (event: 'reorder', node: string, rows: string[]): void;
}

/** What the forms of a component's nodes send. */
export function formChanges(
  nodes: () => EditorNode[],
  emit: FormEmit,
): Pick<FormContext, 'bypassRow' | 'set' | 'reorder'> {
  return {
    bypassRow: (node, row) => emit('bypassRow', node, row.id, !row.bypassed),
    set({ node, row, name, value }) {
      // A box that goes away tells of what the person typed, and its node can be gone too.
      if (!holds(nodes(), node)) {
        return;
      }
      if (row === undefined) {
        emit('setting', node, name, value);
      } else {
        emit('rowSetting', node, row, name, value);
      }
    },
    reorder: (node, rows) => emit('reorder', node, rows),
  };
}
