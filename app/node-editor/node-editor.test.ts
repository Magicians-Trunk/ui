import { mountSuspended } from '@nuxt/test-utils/runtime';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import type { VNode } from 'vue';
import MagiciansNodeEditor from './MagiciansNodeEditor.vue';
import { KEY_STEP, groupsOn, kindOf, networkAt, nodeBorder, rowsMoved } from './network.ts';
import type { EditorNode, EditorWire, NodeKind, WireEnd } from './types.ts';
import { flowIn } from '../../test/flow-in.ts';

const port = (id: string, label: string) => ({ id, label });
const KINDS: NodeKind[] = [
  {
    id: 'step',
    label: 'Step',
    form: 'step',
    inputs: [port('in', 'Input')],
    outputs: [port('out', 'Output')],
    flags: true,
  },
  {
    id: 'plain',
    label: 'Plain',
    form: 'step',
    inputs: [port('a', 'First'), port('b', 'Second')],
    outputs: [],
    flags: false,
  },
  { id: 'group', label: 'Group', form: 'group', inputs: [], outputs: [], flags: true },
  { id: 'list', label: 'List', form: 'list', inputs: [], outputs: [], flags: true },
];
const node = (id: string, kind: string, more: Partial<EditorNode> = {}): EditorNode => ({
  id,
  kind,
  label: `Label ${id}`,
  position: { x: 0, y: 0 },
  bypassed: false,
  displayed: false,
  ...more,
});
const wire = (from: string, to: string): EditorWire => ({
  id: `${from}-${to}`,
  from: { node: from, port: 'out' },
  to: { node: to, port: 'in' },
});
const NODES: EditorNode[] = [
  node('one', 'step', {
    detail: 'Holds one',
    mark: 'Out of order',
    displayed: true,
    position: { x: 40, y: 60 },
  }),
  node('two', 'step', { bypassed: true }),
  node('three', 'step'),
  node('plain', 'plain'),
  node('inner', 'group', { nodes: [node('deep', 'step')], wires: [] }),
  node('rows', 'list', {
    rows: [
      { id: 'r1', label: 'Row one', bypassed: false },
      { id: 'r2', label: 'Row two', bypassed: true },
      { id: 'r3', label: 'Row three', bypassed: false },
    ],
  }),
];
const WIRES = [wire('one', 'two')];

const mounted: { unmount: () => void }[] = [];
afterEach(() => {
  for (const page of mounted.splice(0)) {
    page.unmount();
  }
  vi.restoreAllMocks();
});

/** What the parent draws under a node's own body: a line that names the node. */
const nodeContents = ({ node: shown }: { node: EditorNode }): VNode =>
  h('p', { 'data-contents': shown.id }, `Holds ${shown.label}`);

async function editor(
  props: Record<string, unknown> = {},
  slots: { contents?: typeof nodeContents } = {},
) {
  const page = await mountSuspended(MagiciansNodeEditor, {
    props: { nodes: NODES, wires: WIRES, kinds: KINDS, rootLabel: 'Network', ...props },
    slots,
    attachTo: document.body,
  });
  mounted.push(page);
  await nextTick();
  return page;
}
type Page = Awaited<ReturnType<typeof editor>>;
const button = (page: Page, name: string) => page.find(`button[aria-label="${name}"]`);
const nodeButton = (page: Page, id: string) => page.find(`[data-node="${id}"] [data-choose]`);
const emitted = (page: Page, event: string) => page.emitted(event) ?? [];

describe('the network model', () => {
  const network = { nodes: NODES, wires: WIRES };

  it('opens the network a path of groups leads to, and stops at an id it cannot find', () => {
    expect(networkAt(network, [])).toBe(network);
    expect(networkAt(network, ['inner']).nodes.map(({ id }) => id)).toEqual(['deep']);
    expect(groupsOn(network, ['inner', 'gone']).map(({ id }) => id)).toEqual(['inner']);
    expect(
      networkAt({ nodes: [node('bare', 'group', { nodes: [] })], wires: [] }, ['bare']),
    ).toEqual({
      nodes: [],
      wires: [],
    });
  });

  it('finds a node kind, and fails on a kind it was not given', () => {
    expect(kindOf(KINDS, NODES[0]!).id).toBe('step');
    expect(() => kindOf(KINDS, node('odd', 'unknown'))).toThrow('names the kind unknown');
  });

  it('borders a chosen node with a ring, a bypassed one dashed, and any other plainly', () => {
    expect(nodeBorder(true, true)).toBe('border-primary ring-1 ring-primary');
    expect(nodeBorder(false, true)).toBe('border-dashed border-warning');
    expect(nodeBorder(false, false)).toBe('border-accented');
  });

  it('moves one row of a list to another place', () => {
    expect(rowsMoved(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
  });
});

describe('MagiciansNodeEditor', () => {
  it('names every control, and nests none in another, by axe', async () => {
    const page = await editor();
    const { violations } = await axe.run(page.element, {
      runOnly: {
        type: 'rule',
        values: [
          'button-name',
          'nested-interactive',
          'aria-allowed-attr',
          'aria-valid-attr-value',
          'list',
          'listitem',
        ],
      },
    });
    expect(
      violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(', ')}`),
    ).toEqual([]);
  });

  it('names each node with its kind and state, its detail and its mark', async () => {
    const page = await editor();
    const one = nodeButton(page, 'one');
    expect(one.text()).toContain('Label one');
    expect(one.text()).toContain(', Step, displayed');
    expect(one.text()).toContain('Holds one');
    expect(one.find('[data-mark]').text()).toBe('Out of order');
    expect(nodeButton(page, 'two').text()).toContain(', Step, bypassed');
    expect(button(page, 'Bypass Label two').attributes('aria-pressed')).toBe('true');
    expect(button(page, 'Display Label one').attributes('aria-pressed')).toBe('true');
    expect(button(page, 'Bypass Label plain').exists()).toBe(false);
  });

  it('chooses a node, and lets go of it on a click on the empty pane', async () => {
    const page = await editor();
    await nodeButton(page, 'two').trigger('click');
    expect(emitted(page, 'update:selected')).toEqual([['two']]);
    await page.setProps({ selected: 'two' });
    expect(nodeButton(page, 'two').attributes('aria-pressed')).toBe('true');
    await page.find('.vue-flow__pane').trigger('click');
    expect(emitted(page, 'update:selected').at(-1)).toEqual([undefined]);
  });

  it('chooses several nodes with Shift or Command, and lets go of them all', async () => {
    vi.spyOn(globalThis.navigator, 'platform', 'get').mockReturnValue('MacIntel');
    const page = await editor({ chooseSeveral: true, selected: 'one' });
    expect(nodeButton(page, 'one').attributes('title')).toContain(
      'With Shift or Command, or Shift-Enter, chooses it beside the others',
    );
    await nodeButton(page, 'two').trigger('click', { shiftKey: true });
    expect(emitted(page, 'update:also')).toEqual([[['two']]]);
    await page.setProps({ also: ['two'] });
    expect(nodeButton(page, 'two').attributes('aria-pressed')).toBe('true');
    await nodeButton(page, 'two').trigger('click', { metaKey: true });
    expect(emitted(page, 'update:also').at(-1)).toEqual([[]]);
    await page.setProps({ also: ['three'] });
    await nodeButton(page, 'plain').trigger('keydown', { key: 'Enter', shiftKey: true });
    expect(emitted(page, 'update:also').at(-1)).toEqual([['three', 'plain']]);
    await nodeButton(page, 'one').trigger('click', { shiftKey: true });
    expect(emitted(page, 'update:selected')).toEqual([]);
    expect(emitted(page, 'update:also').at(-1)).toEqual([[]]);
    await page.setProps({ also: ['two'] });
    await page.find('.vue-flow__pane').trigger('click');
    expect(emitted(page, 'update:selected').at(-1)).toEqual([undefined]);
    expect(emitted(page, 'update:also').at(-1)).toEqual([[]]);
  });

  it('chooses several nodes with Ctrl off the Mac, where Command chooses one', async () => {
    vi.spyOn(globalThis.navigator, 'platform', 'get').mockReturnValue('Win32');
    const page = await editor({ chooseSeveral: true, selected: 'one' });
    expect(nodeButton(page, 'one').attributes('title')).toContain(
      'With Shift or Ctrl, or Shift-Enter, chooses it beside the others',
    );
    await nodeButton(page, 'two').trigger('click', { ctrlKey: true });
    expect(emitted(page, 'update:also')).toEqual([[['two']]]);
    await nodeButton(page, 'three').trigger('click', { metaKey: true });
    expect(emitted(page, 'update:selected')).toEqual([['three']]);
  });

  it('runs the open action of a node that has one on Enter, and says so in its tooltip', async () => {
    const page = await editor({
      nodes: [
        node('opens', 'step', { opens: 'Opens Label opens in a tab' }),
        node('shut', 'step', { opens: 'Opens Label shut in a tab', unavailable: 'Not yet.' }),
        node('plain', 'step'),
      ],
      wires: [],
    });
    const opens = nodeButton(page, 'opens');
    expect(opens.attributes('title')).toBe(
      'Chooses the node, and moves it with Alt and an arrow key. Opens Label opens in a tab (Enter)',
    );
    await opens.trigger('keydown', { key: 'Enter' });
    await nodeButton(page, 'shut').trigger('keydown', { key: 'Enter' });
    await nodeButton(page, 'plain').trigger('keydown', { key: 'Enter' });
    expect(emitted(page, 'open')).toEqual([['opens']]);
    expect(page.emitted('update:selected')).toBeUndefined();
  });

  it('chooses one node at a time with Shift where the parent takes one', async () => {
    const page = await editor({ selected: 'one' });
    expect(nodeButton(page, 'one').attributes('title')).not.toContain('Shift');
    await nodeButton(page, 'two').trigger('click', { shiftKey: true });
    expect(emitted(page, 'update:selected')).toEqual([['two']]);
    expect(emitted(page, 'update:also')).toEqual([]);
  });

  it('lets go of the nodes chosen beside the first when a group opens', async () => {
    const page = await editor({ chooseSeveral: true, selected: 'one', also: ['two'] });
    await page.setProps({ path: ['inner'] });
    expect(emitted(page, 'update:also').at(-1)).toEqual([[]]);
  });

  it('keeps the pointer on each node that cannot move, for its own controls', async () => {
    const page = await editor({ movable: false });
    const wrapper = page.find('.vue-flow__node');
    expect(wrapper.attributes('style')).toContain('pointer-events: none');
    expect(wrapper.find('[data-node]').classes()).toContain('pointer-events-auto');
  });

  it('says what a press on each flag does now, as the flag turns on and off', async () => {
    const page = await editor({
      nodes: [node('one', 'step', { displayed: true }), node('two', 'step', { bypassed: true })],
    });
    const title = (name: string) => button(page, name).attributes('title');
    expect(title('Bypass Label one')).toBe(
      'Bypasses the node, so its input passes through unchanged',
    );
    expect(title('Bypass Label two')).toBe('Runs the node again');
    expect(title('Display Label one')).toBe('Opens the output at this node, which shows now');
    expect(title('Display Label two')).toBe('Shows the output at this node');
  });

  it('flags a node bypassed or displayed', async () => {
    const page = await editor();
    await button(page, 'Bypass Label one').trigger('click');
    await button(page, 'Display Label three').trigger('click');
    expect(emitted(page, 'bypass')).toEqual([['one', true]]);
    expect(emitted(page, 'display')).toEqual([['three']]);
  });

  it('moves a node with Alt and an arrow key, and with a drag', async () => {
    const page = await editor();
    const one = nodeButton(page, 'one');
    await one.trigger('keydown', { key: 'ArrowRight', altKey: true });
    await one.trigger('keydown', { key: 'ArrowUp', altKey: true });
    await one.trigger('keydown', { key: 'ArrowLeft' });
    await one.trigger('keydown', { key: 'Enter', altKey: true });
    flowIn(page).vm.$emit('nodeDragStop', { node: { id: 'two', position: { x: 5, y: 6 } } });
    expect(emitted(page, 'move')).toEqual([
      ['one', { x: 40 + KEY_STEP, y: 60 }],
      ['one', { x: 40, y: 60 - KEY_STEP }],
      ['two', { x: 5, y: 6 }],
    ]);
  });

  it('keeps every control where the network is read only, with the reason, and changes nothing', async () => {
    const reason = 'The project is open read only.';
    const page = await editor({ readOnly: reason });
    const bypass = button(page, 'Bypass Label one');
    expect(bypass.attributes()).toMatchObject({ 'aria-disabled': 'true', title: reason });
    await bypass.trigger('click');
    await nodeButton(page, 'one').trigger('keydown', { key: 'ArrowRight', altKey: true });
    await button(page, 'Output of Label one').trigger('click');
    await button(page, 'Bypass Row one').trigger('click');
    await button(page, 'Move Row one').trigger('keydown', { key: ' ' });
    await button(page, 'Move Row one').trigger('keydown', { key: 'ArrowDown' });
    await button(page, 'Move Row one').trigger('pointerdown', { button: 0 });
    expect(button(page, 'Move Row one').attributes()).toMatchObject({
      'aria-pressed': 'false',
      title: reason,
    });
    expect(nodeButton(page, 'one').attributes('title')).toBe('Chooses the node');
    expect(button(page, 'Output of Label one').attributes('title')).toBe(reason);
    for (const event of ['bypass', 'move', 'bypassRow', 'reorder']) {
      expect(emitted(page, event)).toEqual([]);
    }
    flowIn(page).vm.$emit('connect', connection('one', 'three'));
    expect(emitted(page, 'connect')).toEqual([]);
  });

  it('keeps an unavailable node whole, each control disabled with why', async () => {
    const reason = 'Needs a project of its own.';
    const page = await editor({
      nodes: [node('lone', 'group', { unavailable: reason, nodes: [] }), node('empty', 'list')],
      wires: [],
    });
    for (const name of ['Open Label lone', 'Bypass Label lone', 'Display Label lone']) {
      expect(button(page, name).attributes()).toMatchObject({
        'aria-disabled': 'true',
        title: reason,
      });
      await button(page, name).trigger('click');
    }
    await nodeButton(page, 'lone').trigger('click');
    expect(nodeButton(page, 'lone').attributes('title')).toBe(reason);
    for (const event of ['update:path', 'bypass', 'display', 'update:selected']) {
      expect(emitted(page, event)).toEqual([]);
    }
  });

  it('keeps the bypass flag of a node that the person cannot bypass, disabled with why', async () => {
    const reason = 'The compile always writes.';
    const page = await editor({
      nodes: [node('kept', 'step', { bypassUnavailable: reason })],
      wires: [],
    });
    const bypass = button(page, 'Bypass Label kept');
    expect(bypass.attributes()).toMatchObject({ 'aria-disabled': 'true', title: reason });
    await bypass.trigger('click');
    await button(page, 'Display Label kept').trigger('click');
    await nodeButton(page, 'kept').trigger('click');
    expect(emitted(page, 'bypass')).toEqual([]);
    expect(emitted(page, 'display')).toEqual([['kept']]);
    expect(emitted(page, 'update:selected')).toEqual([['kept']]);
  });

  it('writes what a wire says along it', async () => {
    const page = await editor({ wires: [{ ...wire('one', 'two'), label: 'On failure' }] });
    expect(flowIn(page).props('edges')).toMatchObject([{ label: 'On failure' }]);
  });

  it("adds what the parent gives under each node's own body, and keeps the editor's", async () => {
    const page = await editor({}, { contents: nodeContents });
    const one = page.find('[data-node="one"]');
    expect(one.find('[data-contents]').text()).toBe('Holds Label one');
    const wrapper = one.find('[data-node-contents]');
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['nodrag', 'nowheel', 'border-t', 'border-default', 'empty:hidden']),
    );
    expect(wrapper.find('[data-contents]').exists()).toBe(true);
    expect(one.find('[data-choose]').exists()).toBe(true);
    expect(
      page
        .find('[data-node="rows"] li')
        .element.compareDocumentPosition(page.find('[data-contents="rows"]').element),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const plain = await editor();
    expect(plain.find('[data-node-contents]').exists()).toBe(false);
  });

  it('opens a group, and leads back out along its path', async () => {
    const page = await editor();
    await button(page, 'Open Label inner').trigger('click');
    expect(emitted(page, 'update:path')).toEqual([[['inner']]]);
    await page.setProps({ path: ['inner'] });
    expect(page.find('[aria-current="location"]').text()).toBe('Label inner');
    expect(nodeButton(page, 'deep').exists()).toBe(true);
    const back = page.find('nav button');
    expect(back.attributes('title')).toBe('Goes back out to Network');
    await back.trigger('click');
    expect(emitted(page, 'update:path').at(-1)).toEqual([[]]);
  });

  it('bypasses a row of a list, and moves rows with the keys', async () => {
    const page = await editor();
    await button(page, 'Bypass Row two').trigger('click');
    expect(emitted(page, 'bypassRow')).toEqual([['rows', 'r2', false]]);
    const move = async (row: string, ...keys: string[]) => {
      const grip = button(page, `Move ${row}`);
      for (const key of keys) {
        await grip.trigger('keydown', { key });
      }
    };
    await move('Row two', ' ', 'ArrowUp', ' ');
    // An app that gives its rows again, as they were, refuses the move.
    await page.setProps({
      nodes: NODES.map((each) => ({ ...each, rows: each.rows && [...each.rows] })),
    });
    await move('Row two', 'Enter', 'ArrowDown', 'ArrowDown', 'Enter');
    await page.setProps({
      nodes: NODES.map((each) => ({ ...each, rows: each.rows && [...each.rows] })),
    });
    await move('Row one', ' ', 'ArrowUp', ' ');
    await move('Row one', 'ArrowDown', 'Escape');
    expect(emitted(page, 'reorder')).toEqual([
      ['rows', ['r2', 'r1', 'r3']],
      ['rows', ['r1', 'r3', 'r2']],
    ]);
  });
});

/** A wire drawn with the pointer, from one node's output to another's input. */
const connection = (source: string, target: string) => ({
  source,
  sourceHandle: 'out',
  target,
  targetHandle: 'in',
});

describe('the wires of MagiciansNodeEditor', () => {
  it('starts a wire at an output port, ends it at an input port, and cancels it', async () => {
    const page = await editor();
    const output = button(page, 'Output of Label one');
    expect(output.attributes('title')).toContain('Starts a wire from Label one');
    await output.trigger('click');
    expect(output.attributes('aria-pressed')).toBe('true');
    expect(output.attributes('title')).toBe('Cancels the wire from Label one');
    await output.trigger('click');
    expect(output.attributes('aria-pressed')).toBe('false');
    await output.trigger('click');
    const input = button(page, 'Input of Label three');
    expect(input.attributes('title')).toBe('Ends the wire at Label three');
    await input.trigger('click');
    expect(emitted(page, 'connect')).toEqual([
      [{ from: { node: 'one', port: 'out' }, to: { node: 'three', port: 'in' } }],
    ]);
  });

  it('refuses a wire back to its own node, one already there, and one the parent refuses', async () => {
    const page = await editor({
      wireRefusal: (_: WireEnd, to: WireEnd) =>
        to.node === 'three' ? 'Three takes no wire.' : undefined,
    });
    await button(page, 'Output of Label one').trigger('click');
    const titles = ['one', 'two', 'three'].map((id) =>
      button(page, `Input of Label ${id}`).attributes('title'),
    );
    expect(titles).toEqual([
      'A wire cannot end at the node it starts from.',
      'This wire is already there.',
      'Three takes no wire.',
    ]);
    await button(page, 'Input of Label two').trigger('click');
    expect(emitted(page, 'connect')).toEqual([]);
    const flow = flowIn(page);
    expect(flow.props('isValidConnection')).toBeTypeOf('function');
    flow.vm.$emit('connect', connection('one', 'three'));
    flow.vm.$emit('connect', connection('two', 'one'));
    expect(emitted(page, 'connect')).toEqual([
      [{ from: { node: 'two', port: 'out' }, to: { node: 'one', port: 'in' } }],
    ]);
  });

  it('takes off the wires at an input port when no wire is started', async () => {
    const page = await editor();
    const input = button(page, 'Input of Label two');
    expect(input.attributes('title')).toBe('Takes off the wire from Label one');
    await input.trigger('click');
    expect(emitted(page, 'disconnect')).toEqual([['one-two']]);
    const empty = button(page, 'First of Label plain');
    expect(empty.attributes()).toMatchObject({
      'aria-disabled': 'true',
      title: 'No wire is started. Press an output port first.',
    });
  });

  it('ends a started wire on Escape, and takes a wire drawn with the pointer', async () => {
    const page = await editor();
    const output = button(page, 'Output of Label one');
    await output.trigger('click');
    await page.find('[data-node-editor]').trigger('keydown', { key: 'Escape' });
    expect(output.attributes('aria-pressed')).toBe('false');
    flowIn(page).vm.$emit('connect', connection('two', 'three'));
    expect(emitted(page, 'connect')).toEqual([
      [{ from: { node: 'two', port: 'out' }, to: { node: 'three', port: 'in' } }],
    ]);
  });

  it('starts a wire by a drag only at a port that takes one', async () => {
    const page = await editor({
      nodes: [node('one', 'step'), node('two', 'step', { unavailable: 'Not yet.' })],
      wires: [],
    });
    const takes = (id: string) =>
      page
        .findAll(`[data-node="${id}"] .vue-flow__handle`)
        .map((handle) => handle.classes().includes('connectable'));
    expect(takes('one')).toEqual([true, true]);
    expect(takes('two')).toEqual([false, false]);
  });

  it('puts the ports along the top and bottom of a network that runs down', async () => {
    const page = await editor({ direction: 'down' });
    const handles = page.findAll('[data-node="plain"] .vue-flow__handle');
    expect(handles.map((handle) => handle.classes().includes('vue-flow__handle-top'))).toEqual([
      true,
      true,
    ]);
    expect(handles.map((handle) => handle.attributes('style'))).toEqual([
      expect.stringContaining('left: 33.3'),
      expect.stringContaining('left: 66.6'),
    ]);
    expect(page.find('[data-node="one"] .vue-flow__handle-bottom').exists()).toBe(true);
  });

  it('zooms and fits the network from its buttons', async () => {
    const page = await editor();
    for (const name of ['Zoom in', 'Zoom out', 'Fit the network']) {
      await button(page, name).trigger('click');
    }
    expect(page.find('.vue-flow__minimap').exists()).toBe(true);
  });
});
