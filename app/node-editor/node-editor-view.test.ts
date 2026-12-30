import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KeepAlive, defineComponent, h, nextTick, shallowRef } from 'vue';
import { LetterCanvas } from '../../test/letter-canvas.ts';
import MagiciansNodeEditor from './MagiciansNodeEditor.vue';
import type { EditorNode, NodeKind } from './types.ts';

const KINDS: NodeKind[] = [
  { id: 'step', label: 'Step', form: 'step', inputs: [], outputs: [], flags: false },
  { id: 'frame', label: 'Frame', form: 'group', inputs: [], outputs: [], flags: false },
];
const node = (id: string, more: Partial<EditorNode> = {}): EditorNode => ({
  id,
  kind: 'step',
  label: `Label ${id}`,
  position: { x: 0, y: 0 },
  bypassed: false,
  displayed: false,
  ...more,
});
const NODES = [
  node('still'),
  node('toy', { plays: true }),
  node('shut', { plays: true, unavailable: 'Closed.' }),
];

const mounted: { unmount: () => void }[] = [];
afterEach(() => {
  vi.unstubAllGlobals();
  for (const page of mounted.splice(0)) {
    page.unmount();
  }
});

const view = ({ node: shown }: { node: EditorNode }) =>
  h('button', { 'data-toy': shown.id }, `View of ${shown.label}`);

async function editor(slots: { view?: typeof view } = {}, props: Record<string, unknown> = {}) {
  const page = await mountSuspended(MagiciansNodeEditor, {
    props: { nodes: NODES, wires: [], kinds: KINDS, rootLabel: 'Network', ...props },
    slots,
    attachTo: document.body,
  });
  mounted.push(page);
  await nextTick();
  return page;
}
type Page = Awaited<ReturnType<typeof editor>>;
const toy = (page: Page, id: string) => page.find(`[data-toy="${id}"]`);

/** The presses in the view of a node that reach the network around it. */
async function reaches(page: Page, id: string) {
  const heard: string[] = [];
  const presses = ['mousedown', 'touchstart', 'dblclick', 'wheel'];
  const around = page.find('.vue-flow__nodes').element;
  const hear = ({ type }: Event) => heard.push(type);
  for (const press of presses) {
    around.addEventListener(press, hear);
    await toy(page, id).trigger(press);
    around.removeEventListener(press, hear);
  }
  return heard;
}

describe('the view in a node', () => {
  it('stands under the label, and no node has one unless the parent draws it', async () => {
    const page = await editor({ view });
    const one = page.find('[data-node="toy"]');
    expect(one.find('[data-node-view]').text()).toBe('View of Label toy');
    expect(
      one
        .find('[data-choose]')
        .element.compareDocumentPosition(one.find('[data-node-view]').element),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const plain = await editor();
    expect(plain.find('[data-node-view]').exists()).toBe(false);
  });

  it('tells the parent of each press and key in it, and chooses no node', async () => {
    const page = await editor({ view });
    await toy(page, 'toy').trigger('pointerdown');
    await toy(page, 'toy').trigger('click');
    await toy(page, 'toy').trigger('keydown', { key: 'Enter' });
    await toy(page, 'toy').trigger('keydown', { key: 'Tab' });
    expect(page.emitted('play')).toEqual([['toy'], ['toy']]);
    expect(page.emitted('update:selected')).toBeUndefined();
  });

  it('keeps the presses that move and pan, and leaves scroll to the network', async () => {
    const page = await editor({ view });
    expect(await reaches(page, 'toy')).toEqual(['wheel']);
  });

  it('leaves every press to the network where the node does not play, or cannot be used', async () => {
    const page = await editor({ view });
    for (const id of ['still', 'shut']) {
      expect(await reaches(page, id)).toEqual(['mousedown', 'touchstart', 'dblclick', 'wheel']);
      await toy(page, id).trigger('pointerdown');
    }
    expect(page.emitted('play')).toBeUndefined();
  });
});

/** The views that the list form shows. */
const listed = (page: Page) => page.findAll('ol [data-node-view]').map((each) => each.text());

/** The control of a node's open action, in one form of the network. */
const show = (page: Page, form: string, id: string) =>
  page.find(`${form} [data-node="${id}"] [aria-label="Show Label ${id}"]`);

describe('the open action of a node with an address', () => {
  const opened = { opens: 'Opens the page in a tab', address: '/page' };
  const nodes = [
    node('linked', opened),
    node('plain', { opens: 'Opens it' }),
    node('shut', { ...opened, unavailable: 'Closed.' }),
  ];

  it('is a link to it in both forms, and Enter on the node still asks the parent', async () => {
    const page = await editor({}, { nodes, listBelow: 40 });
    for (const form of ['ol', '[data-network]']) {
      const link = show(page, form, 'linked');
      expect(link.element.tagName).toBe('A');
      expect(link.attributes('href')).toBe('/page');
      expect(link.attributes('title')).toBe('Opens the page in a tab');
    }
    await page.find('[data-network] [data-node="linked"] [data-choose]').trigger('keydown', {
      key: 'Enter',
    });
    expect(page.emitted('open')).toEqual([['linked']]);
  });

  it('stays a button on a node with no address, and on one that the person cannot use', async () => {
    const page = await editor({}, { nodes });
    expect(show(page, '[data-network]', 'plain').element.tagName).toBe('BUTTON');
    const shut = show(page, '[data-network]', 'shut');
    expect(shut.element.tagName).toBe('BUTTON');
    expect(shut.attributes('title')).toBe('Closed.');
  });
});

describe('the name of a node with a heading level', () => {
  it('is a heading in both forms, and no other name is', async () => {
    const nodes = [node('section', { heading: 2 }), node('still')];
    const page = await editor({}, { nodes, listBelow: 40 });
    for (const form of ['ol', '[data-network]']) {
      const headings = page.findAll(`${form} :is(h1, h2, h3)`);
      expect(headings.map((each) => each.element.tagName)).toEqual(['H2']);
      expect(headings[0]!.find('[data-choose]').text()).toContain('Label section');
    }
  });
});

describe('the scroll of the list form', () => {
  it('is as the person left it once a KeepAlive puts the editor back on the page', async () => {
    const shows = shallowRef(true);
    const props = { nodes: NODES, wires: [], kinds: KINDS, rootLabel: 'Network', listBelow: 40 };
    const page = await mountSuspended(
      defineComponent(
        () => () =>
          h(KeepAlive, null, {
            default: () => [shows.value ? h(MagiciansNodeEditor, props) : h('p')],
          }),
      ),
      { attachTo: document.body },
    );
    mounted.push(page);
    const list = document.querySelector('ol[aria-label="Nodes of the network"]')!;
    list.scrollTop = 120;
    list.dispatchEvent(new Event('scroll'));
    shows.value = false;
    await nextTick();
    // A browser forgets the scroll of what leaves the page.
    list.scrollTop = 0;
    shows.value = true;
    await nextTick();
    expect(list.isConnected).toBe(true);
    expect(list.scrollTop).toBe(120);
  });
});

describe('the view in the list form', () => {
  const nodes = [
    node('told', { viewListed: true, plays: true }),
    node('still'),
    node('group', {
      kind: 'frame',
      nodes: [node('held', { viewListed: true }), node('quiet')],
      wires: [],
    }),
  ];
  const props = { nodes, listBelow: 40, expandInPlace: true, expanded: ['group'] };

  it('shows for each node that lists it, also in an expanded group, and takes its play', async () => {
    const page = await editor({ view }, props);
    expect(listed(page)).toEqual(['View of Label told', 'View of Label held']);
    await page.find('ol [data-toy="told"]').trigger('pointerdown');
    expect(page.emitted('play')).toEqual([['told']]);
  });

  it('is not there where the parent draws none', async () => {
    expect(listed(await editor({}, props))).toEqual([]);
  });
});

const head = (page: Page, id: string) =>
  page.find<HTMLElement>(`[data-node="${id}"] [data-node-head]`);

describe('a node with a height of its own', () => {
  const nodes = [node('sized', { height: 9 }), node('free')];

  it('keeps its card at that height and cuts off the rest, and any other is as high as it needs', async () => {
    const page = await editor({ view }, { nodes });
    expect(head(page, 'sized').element.style.height).toBe('9rem');
    expect(head(page, 'sized').classes()).toContain('overflow-clip');
    expect(head(page, 'free').element.style.height).toBe('');
    expect(head(page, 'free').classes()).not.toContain('overflow-clip');
  });

  it('takes the height that a stage lays it out at instead, inside one', async () => {
    vi.stubGlobal('OffscreenCanvas', LetterCanvas);
    const stage = {
      ...node('stage'),
      kind: 'frame',
      position: undefined,
      nodes: [{ ...node('sized', { height: 9 }), position: undefined }],
      wires: [],
    };
    const page = await editor({}, { nodes: [stage], stages: true, expanded: ['stage'] });
    expect(head(page, 'sized').element.style.height).toBe('');
  });
});

const fit = (page: Page) => page.find('button[aria-label="Fit the network"]').attributes('title');

describe('the fit button', () => {
  it('says that it shows the whole network, unless the parent says what its own fit does', async () => {
    expect(fit(await editor())).toBe('Fits the whole network on screen');
    const says = 'Fits the graph to the width of the page';
    expect(fit(await editor({}, { fitSays: says }))).toBe(says);
  });
});

const nameIn = (page: Page, form: string) =>
  page.find(`${form} [data-node="still"] [data-choose] span`).classes();

describe('the name of a node', () => {
  it('wraps in the list form, and is cut off to fit its card in the network', async () => {
    const page = await editor({}, { listBelow: 40 });
    expect(nameIn(page, 'ol')).toContain('wrap-break-word');
    expect(nameIn(page, 'ol')).not.toContain('truncate');
    expect(nameIn(page, '.vue-flow')).toContain('truncate');
  });

  it('wraps in a card that keeps one height', async () => {
    const page = await editor({}, { nodes: [node('still', { height: 9 })] });
    expect(nameIn(page, '.vue-flow')).toContain('wrap-break-word');
  });
});
