import { mountSuspended } from '@nuxt/test-utils/runtime';
import { NodeChangeset } from '@xyflow/vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import MagiciansNodeEditor from './MagiciansNodeEditor.vue';
import type { EditorNode, EditorWire, NodeKind } from './types.ts';
import { flowIn } from '../../test/flow-in.ts';

const KINDS: NodeKind[] = [
  {
    id: 'step',
    label: 'Step',
    form: 'step',
    inputs: [{ id: 'in', label: 'Input' }],
    outputs: [{ id: 'out', label: 'Output' }],
    flags: false,
  },
  { id: 'group', label: 'Group', form: 'group', inputs: [], outputs: [], flags: false },
];
const node = (id: string, x: number, more: Partial<EditorNode> = {}): EditorNode => ({
  id,
  kind: 'step',
  label: `Label ${id}`,
  position: { x, y: 0 },
  bypassed: false,
  displayed: false,
  ...more,
});
const wire = (from: string, to: string): EditorWire => ({
  id: `${from}-${to}`,
  from: { node: from, port: 'out' },
  to: { node: to, port: 'in' },
});
const NODES = [
  node('one', 0),
  node('two', 300),
  node('group', 600, {
    kind: 'group',
    nodes: [node('first', 0), node('second', 300)],
    wires: [wire('first', 'second')],
  }),
];

/** Whether the browser tells of the size of what it starts to observe. */
let tells = true;
beforeEach(() => {
  tells = true;
  vi.spyOn(HTMLElement.prototype, 'checkVisibility').mockReturnValue(true);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(40);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly resized: (entries: { target: Element }[]) => void) {}
      observe(target: Element) {
        if (tells) {
          this.resized([{ target }]);
        }
      }
      unobserve() {}
      disconnect() {}
    },
  );
});

const mounted: { unmount: () => void }[] = [];
afterEach(() => {
  for (const page of mounted.splice(0)) {
    page.unmount();
  }
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function editor(props: Record<string, unknown> = {}, slots = {}) {
  const page = await mountSuspended(MagiciansNodeEditor, {
    props: {
      nodes: NODES,
      wires: [wire('one', 'two')],
      kinds: KINDS,
      rootLabel: 'Network',
      expandInPlace: true,
      ...props,
    },
    slots,
    attachTo: document.body,
  });
  mounted.push(page);
  await nextTick();
  await nextTick();
  return page;
}
/** A body that the app draws in a node. */
const ownBody = () => h('input', { 'aria-label': 'Own body' });
type Page = Awaited<ReturnType<typeof editor>>;
const wiresOf = (page: Page) =>
  page.findAll('.vue-flow__edge').map((each) => each.attributes('data-id'));
const drawnNode = (page: Page, id: string) =>
  page.find<HTMLElement>(`.vue-flow__node[data-id="${id}"]`).element;

describe('the nodes that Vue Flow draws', () => {
  it('keep their wires through a new layout, before the browser measures them again', async () => {
    const page = await editor();
    expect(wiresOf(page)).toEqual(['one-two']);
    tells = false;
    await page.setProps({ nodes: [node('one', 40), ...NODES.slice(1)] });
    await nextTick();
    expect(drawnNode(page, 'one').style.transform).toBe('translate(40px,0px)');
    expect(drawnNode(page, 'one').style.visibility).toBe('visible');
    expect(wiresOf(page)).toEqual(['one-two']);
  });

  it('keep what has the focus through a new layout, with a body of the app too', async () => {
    for (const slots of [{}, { node: ownBody }]) {
      const page = await editor({}, slots);
      const inNode = drawnNode(page, 'one').querySelector<HTMLElement>('button, input')!;
      inNode.focus();
      await page.setProps({ nodes: [node('one', 40), ...NODES.slice(1)] });
      await nextTick();
      expect(drawnNode(page, 'one').style.transform).toBe('translate(40px,0px)');
      expect(document.activeElement).toBe(inNode);
    }
  });

  it('follow a drag, and take the place that the next layout gives', async () => {
    const page = await editor();
    flowIn(page).vm.$emit(
      'nodesChange',
      new NodeChangeset([{ id: 'one', type: 'position', position: { x: 70, y: 80 } }]),
    );
    await nextTick();
    expect(drawnNode(page, 'one').style.transform).toBe('translate(70px,80px)');
    expect(wiresOf(page)).toEqual(['one-two']);
    await page.setProps({ nodes: [...NODES] });
    await nextTick();
    expect(drawnNode(page, 'one').style.transform).toBe('translate(0px,0px)');
  });

  it('stand over the wires of their own level, in a group too', async () => {
    const page = await editor({ expanded: ['group'] });
    await nextTick();
    const level = (id: string) =>
      page.find(`.vue-flow__edge[data-id="${id}"]`).element.parentElement!.style.zIndex;
    expect([level('one-two'), drawnNode(page, 'one').style.zIndex]).toEqual(['0', '0']);
    expect([level('first-second'), drawnNode(page, 'first').style.zIndex]).toEqual(['1', '1']);
  });
});
