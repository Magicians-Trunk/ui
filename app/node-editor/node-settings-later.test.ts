import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MagiciansNodeEditor from './MagiciansNodeEditor.vue';
import NodeEditorSettingsWait from './NodeEditorSettingsWait.vue';
import type { EditorNode, NodeKind } from './types.ts';

vi.mock('#build/node-settings', () => import('./node-settings-later.ts'));

const KINDS: NodeKind[] = [
  { id: 'step', label: 'Step', form: 'step', inputs: [], outputs: [], flags: false },
  { id: 'list', label: 'List', form: 'list', inputs: [], outputs: [], flags: false },
];
const settings = {
  schema: { type: 'object', properties: { size: { type: 'string', title: 'Size' } } },
  data: { size: 'Large' },
};
const node = (id: string, more: Partial<EditorNode>): EditorNode => ({
  id,
  kind: 'step',
  label: id,
  position: { x: 0, y: 0 },
  bypassed: false,
  displayed: false,
  ...more,
});

let mounted: { unmount: () => void } | undefined;
afterEach(() => mounted?.unmount());

async function editor(nodes: EditorNode[]) {
  const page = await mountSuspended(MagiciansNodeEditor, {
    props: { nodes, wires: [], kinds: KINDS, rootLabel: 'Network' },
    attachTo: document.body,
  });
  mounted = page;
  await flushPromises();
  return page;
}
const waits = '[aria-label="Loading the settings"]';

describe('the forms of settings, in an app that loads them apart', () => {
  it('load once a node shows its settings', async () => {
    const page = await editor([node('one', { settings })]);
    await vi.dynamicImportSettled();
    await flushPromises();
    expect(page.find(waits).exists()).toBe(false);
    expect(page.find('[data-node="one"] [data-node-settings]').text()).toContain('Size');
  });

  it('load once a row of a list opens its settings', async () => {
    const rows = [{ id: 'row', label: 'Row', bypassed: false, settings }];
    const page = await editor([node('many', { kind: 'list', rows })]);
    expect(page.find('[data-node-settings]').exists()).toBe(false);
    await page.find('button[title="Opens the settings of this row"]').trigger('click');
    await vi.dynamicImportSettled();
    await flushPromises();
    expect(page.find('[data-node="many"] [data-node-settings]').exists()).toBe(true);
  });

  it('have a skeleton in their place until then, or why they did not load', async () => {
    const wait = await mountSuspended(NodeEditorSettingsWait);
    expect(wait.find(waits).attributes('role')).toBe('status');
    await wait.setProps({ error: new Error('no answer') });
    expect(wait.find('[role=alert]').text()).toBe('The settings failed to load: no answer');
    expect(wait.find(waits).exists()).toBe(false);
  });
});
