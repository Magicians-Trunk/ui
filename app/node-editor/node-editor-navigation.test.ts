import { mountSuspended } from '@nuxt/test-utils/runtime';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import type { VNode } from 'vue';
import MagiciansNodeEditor from './MagiciansNodeEditor.vue';
import { KEY_STEP, inOrder, nodeBorder, pinchedAt } from './network.ts';
import type { EditorNode, NodeKind } from './types.ts';
import { flowIn } from '../../test/flow-in.ts';

/** A rem in pixels, as the test page draws it. */
const REM = 16;
/** The width in rem below which the editor shows its list form, as the landing gives it. */
const LIST_WIDTH = 40;
/** The list form's width in pixels while it shows: any width below the list width. */
const SHOWN_LIST = 30 * REM;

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
  { id: 'group', label: 'Group', form: 'group', inputs: [], outputs: [], flags: false },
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
const NODES: EditorNode[] = [
  node('one', 'step', { detail: 'Holds one', displayed: true, mark: 'Planned' }),
  node('two', 'step', { opens: 'Opens Label two in a tab', width: 20 }),
  node('shut', 'step', { opens: 'Opens Label shut in a tab', unavailable: 'Not yet.' }),
  node('inner', 'group', { nodes: [node('deep', 'step')], wires: [] }),
];
const ORDER = ['two', 'inner', 'one'];

/** The list form's width in pixels, which is 0 while CSS hides it. */
let listWidth = 0;
/** What the list's observer would hear as the list changes size. */
let resized: (() => void) | undefined;
/** The elements that an observer watches for the editor's own sake. */
let observed: Element[] = [];
const isList = (el: Element) => el.getAttribute('data-editor-form')?.endsWith('-list') === true;
beforeEach(() => {
  listWidth = 0;
  resized = undefined;
  observed = [];
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return isList(this) ? listWidth : 0;
  });
  // The test page applies no container query, so an element hides as the list's width says.
  vi.spyOn(Element.prototype, 'checkVisibility').mockImplementation(function (this: Element) {
    if (!this.isConnected) {
      return false;
    }
    const form = this.closest('[data-editor-form]');
    return form === null || isList(form) === listWidth > 0;
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly measure: () => void) {}
      observe(el: Element) {
        if (isList(el)) {
          observed.push(el);
          resized = this.measure;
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
  document.body.replaceChildren();
});

/** The body a parent draws for a node, with what the editor's `node` slot hands it. */
type DrawnBody = (scope: {
  node: EditorNode;
  runAction: () => void;
  keydown: (event: KeyboardEvent) => void;
}) => VNode;

async function editor(props: Record<string, unknown> = {}, body?: DrawnBody) {
  const page = await mountSuspended(MagiciansNodeEditor, {
    props: { nodes: NODES, wires: [], kinds: KINDS, rootLabel: 'Network', ...props },
    slots: body === undefined ? {} : { node: body },
    attachTo: document.body,
  });
  mounted.push(page);
  await nextTick();
  return page;
}
type Page = Awaited<ReturnType<typeof editor>>;
const button = (page: Page, name: string) => page.find(`button[aria-label="${name}"]`);
const list = (page: Page) => page.find('[data-editor-form$="-list"]');
const network = (page: Page) => page.find('[data-network]');
const ids = (form: ReturnType<typeof list>) =>
  form.findAll('[data-node]').map((each) => each.attributes('data-node'));
const choose = (form: ReturnType<typeof list>, id: string) =>
  form.find<HTMLElement>(`[data-node="${id}"] [data-choose]`);
/** Takes focus off whatever has it, so it falls to the page. */
function blurAll() {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
}

/** A wheel over the network, with Ctrl held where `ctrlKey` says, as a touchpad pinch sends it. */
function wheel(deltaY: number, ctrlKey: boolean) {
  const event = new WheelEvent('wheel', { deltaY, cancelable: true, bubbles: true });
  // The test page's WheelEvent leaves out the keys held and the pointer's place, so the test sets them.
  Object.defineProperties(event, {
    ctrlKey: { value: ctrlKey },
    clientX: { value: 0 },
    clientY: { value: 0 },
  });
  return event;
}

/** Mounts the editor with its list form, the list shown where `shown` says. */
async function withList(shown: boolean, props: Record<string, unknown> = {}) {
  listWidth = shown ? SHOWN_LIST : 0;
  return editor({ listBelow: LIST_WIDTH, order: ORDER, ...props });
}

/**
 * Swaps the forms as CSS would when the pane crosses the list width. Where `falls` says, focus on
 * the form that hides falls to the page, as some browsers drop it from a hidden element.
 */
async function swapTo(form: 'list' | 'network', falls = false) {
  listWidth = form === 'list' ? SHOWN_LIST : 0;
  if (falls) {
    blurAll();
  }
  resized!();
  await nextTick();
  await nextTick();
}

describe('the network model', () => {
  it('puts the nodes in the order given, and the ones it leaves out after, in their own order', () => {
    expect(inOrder(NODES, ['inner', 'one']).map(({ id }) => id)).toEqual([
      'inner',
      'one',
      'two',
      'shut',
    ]);
  });

  it('zooms a pinch about the pointer, by the wheel mode, inside the zoom range', () => {
    const range = { min: 0.5, max: 2 };
    const at = { x: 100, y: 50 };
    const from = { x: 0, y: 0, zoom: 1 };
    const zoomed = (deltaY: number, deltaMode: number) =>
      pinchedAt(from, at, { deltaY, deltaMode }, range).zoom;
    const { x, y, zoom } = pinchedAt(from, at, { deltaY: -10, deltaMode: 0 }, range);
    expect(zoom).toBeCloseTo(2 ** 0.2);
    expect((at.x - x) / zoom).toBeCloseTo(at.x);
    expect((at.y - y) / zoom).toBeCloseTo(at.y);
    expect(zoomed(0.4, 1)).toBeCloseTo(2 ** -0.2);
    expect(zoomed(0.02, 2)).toBeCloseTo(2 ** -0.2);
    const near = { x: 0, y: 0, zoom: 0.51 };
    expect(pinchedAt(near, at, { deltaY: 10, deltaMode: 0 }, range).zoom).toBe(0.5);
  });

  it('zooms one notch of a mouse wheel no further than one press of a zoom button', () => {
    const range = { min: 0.01, max: 10 };
    const notch = (deltaY: number) =>
      pinchedAt({ x: 0, y: 0, zoom: 1 }, { x: 0, y: 0 }, { deltaY, deltaMode: 0 }, range).zoom;
    expect(notch(-100)).toBeCloseTo(1.2);
    expect(notch(100)).toBeCloseTo(1 / 1.2);
  });
});

describe('MagiciansNodeEditor navigation', () => {
  it('draws the nodes in the order Tab moves through them', async () => {
    const page = await editor({ order: ORDER });
    expect(ids(network(page))).toEqual(['two', 'inner', 'one', 'shut']);
  });

  it('takes the ports out of the Tab order where the network is read only', async () => {
    const page = await editor({ readOnly: 'The landing shows the network to explore.' });
    expect(button(page, 'Input of Label one').attributes('tabindex')).toBe('-1');
    const open = await editor();
    expect(button(open, 'Input of Label one').attributes('tabindex')).toBeUndefined();
  });

  it('zooms on scroll, or pans on scroll where the parent asks', async () => {
    const page = await editor();
    expect(flowIn(page).props('panOnScroll')).toBe(false);
    await page.setProps({ scrollPans: true });
    expect(flowIn(page).props('panOnScroll')).toBe(true);
  });

  it('zooms on a touchpad pinch off the Mac where scroll pans, and leaves other wheels to Vue Flow', async () => {
    vi.spyOn(globalThis.navigator, 'platform', 'get').mockReturnValue('Win32');
    const page = await editor({ scrollPans: true });
    const pane = network(page).element;
    const transform = () => page.find<HTMLElement>('.vue-flow__viewport').element.style.transform;
    const before = transform();
    const plain = wheel(10, false);
    pane.dispatchEvent(plain);
    expect(plain.defaultPrevented).toBe(false);
    const pinch = wheel(-10, true);
    pane.dispatchEvent(pinch);
    await nextTick();
    expect(pinch.defaultPrevented).toBe(true);
    expect(transform()).not.toBe(before);
    vi.spyOn(globalThis.navigator, 'platform', 'get').mockReturnValue('MacIntel');
    const onMac = wheel(-10, true);
    pane.dispatchEvent(onMac);
    expect(onMac.defaultPrevented).toBe(false);
    await page.setProps({ scrollPans: false });
    vi.spyOn(globalThis.navigator, 'platform', 'get').mockReturnValue('Win32');
    const zooms = wheel(-10, true);
    pane.dispatchEvent(zooms);
    expect(zooms.defaultPrevented).toBe(false);
  });

  it('draws a node at its own width in rem, and the others at the editor width', async () => {
    const page = await editor();
    const two = page.find('[data-node="two"]');
    expect(two.attributes('style')).toContain('width: 20rem');
    expect(two.classes()).not.toContain('w-48');
    expect(page.find('[data-node="one"]').classes()).toContain('w-48');
  });

  it('names the key beside the app sentence in the tooltip, unchanged', async () => {
    const page = await editor({ nodes: [node('grim', 'step', { opens: 'GrimSpec opens' })] });
    expect(choose(network(page), 'grim').attributes('title')).toBe(
      'Chooses the node, and moves it with Alt and an arrow key. GrimSpec opens (Enter)',
    );
  });

  it('chooses a node that has an action on Shift-Enter, and runs nothing', async () => {
    const page = await editor({ chooseSeveral: true });
    await choose(network(page), 'two').trigger('keydown', { key: 'Enter', shiftKey: true });
    expect(page.emitted('update:selected')).toEqual([['two']]);
    expect(page.emitted('open')).toBeUndefined();
  });

  it('gives a group with an action a button for each, by their own names', async () => {
    const page = await editor({
      nodes: [node('both', 'group', { opens: 'Opens Label both in a tab', nodes: [], wires: [] })],
    });
    const show = button(page, 'Show Label both');
    expect(show.attributes('title')).toBe('Opens Label both in a tab');
    await show.trigger('click');
    expect(page.emitted('open')).toEqual([['both']]);
    await button(page, 'Open Label both').trigger('click');
    expect(page.emitted('update:path')).toEqual([[['both']]]);
  });

  it('hands a body the parent draws the node action and keys', async () => {
    const page = await editor(
      { nodes: [node('two', 'step', { opens: 'Opens Label two in a tab' })] },
      ({ node: drawn, runAction, keydown }) =>
        h(
          'button',
          { type: 'button', 'data-body': drawn.id, onClick: runAction, onKeydown: keydown },
          drawn.label,
        ),
    );
    const body = page.find('[data-body="two"]');
    await body.trigger('click');
    await body.trigger('keydown', { key: 'Enter' });
    expect(page.emitted('open')).toEqual([['two'], ['two']]);
    await body.trigger('keydown', { key: 'ArrowDown', altKey: true });
    expect(page.emitted('move')).toEqual([['two', { x: 0, y: KEY_STEP }]]);
  });
});

describe('the list form', () => {
  it('has no list, no query and no observer where the parent gives no list width', async () => {
    const page = await editor();
    expect(list(page).exists()).toBe(false);
    expect(page.find('style').exists()).toBe(false);
    expect(page.find('[data-node-editor]').attributes('style')).toBeUndefined();
    expect(observed).toEqual([]);
  });

  it('swaps the forms by a container query in rem, so CSS draws the right one from the start', async () => {
    const page = await withList(false);
    const container = /container: (node-editor-[\w-]+) \/ inline-size/.exec(
      page.find('[data-node-editor]').attributes('style')!,
    )![1];
    expect(page.find('style').text()).toBe(
      [
        `@container ${container} (width < ${LIST_WIDTH}rem) { [data-editor-form="${container}-network"] { display: none; } }`,
        `@container ${container} (width >= ${LIST_WIDTH}rem) { [data-editor-form="${container}-list"] { display: none; } }`,
      ].join('\n'),
    );
    expect(network(page).attributes('data-editor-form')).toBe(`${container}-network`);
    expect(list(page).attributes('data-editor-form')).toBe(`${container}-list`);
    expect(observed).toEqual([list(page).element]);
  });

  it('lists the nodes in the Tab order, each with its state, detail and mark', async () => {
    const page = await withList(true);
    expect(ids(list(page))).toEqual(['two', 'inner', 'one', 'shut']);
    const one = choose(list(page), 'one');
    expect(one.text()).toContain(', Step, displayed');
    expect(one.text()).toContain('Holds one');
    expect(one.find('[data-mark]').text()).toBe('Planned');
    expect(list(page).find('ol[aria-label="Nodes of the network"]').attributes('role')).toBe(
      'list',
    );
  });

  it('names every control of the list, and nests none in another, by axe', async () => {
    const page = await withList(true);
    const { violations } = await axe.run(list(page).element, {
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

  it('chooses a node of the list, and runs its action on Enter and from its button', async () => {
    const page = await withList(true);
    const one = choose(list(page), 'one');
    expect(one.attributes('title')).toBe('Chooses the node');
    expect(choose(list(page), 'two').attributes('title')).toBe(
      'Chooses the node. Opens Label two in a tab (Enter)',
    );
    await one.trigger('click');
    expect(page.emitted('update:selected')).toEqual([['one']]);
    await page.setProps({ selected: 'one' });
    expect(list(page).find('[data-node="one"]').classes()).toContain('border-primary');
    await one.trigger('keydown', { key: 'ArrowRight', altKey: true });
    expect(page.emitted('move')).toBeUndefined();
    await choose(list(page), 'two').trigger('keydown', { key: 'Enter' });
    await list(page).find('button[aria-label="Show Label two"]').trigger('click');
    expect(page.emitted('open')).toEqual([['two'], ['two']]);
  });

  it('borders a bypassed node in the list as the network does', async () => {
    const page = await withList(true, { nodes: [node('one', 'step', { bypassed: true })] });
    const dashed = nodeBorder(false, true).split(' ');
    expect(list(page).find('[data-node="one"]').classes()).toEqual(expect.arrayContaining(dashed));
    expect(network(page).find('[data-node="one"]').classes()).toEqual(
      expect.arrayContaining(dashed),
    );
  });

  it('keeps the buttons of a node in the list that the person cannot use, with why', async () => {
    const page = await withList(true);
    const show = list(page).find('button[aria-label="Show Label shut"]');
    expect(show.attributes('aria-disabled')).toBe('true');
    expect(show.attributes('title')).toBe('Not yet.');
    expect(choose(list(page), 'shut').attributes('title')).toBe('Not yet.');
    await show.trigger('click');
    await choose(list(page), 'shut').trigger('click');
    await choose(list(page), 'shut').trigger('keydown', { key: 'Enter' });
    expect(page.emitted('open')).toBeUndefined();
    expect(page.emitted('update:selected')).toBeUndefined();
    const group = await withList(true, {
      nodes: [node('inner', 'group', { unavailable: 'Not yet.', nodes: [], wires: [] })],
    });
    await list(group).find('button[aria-label="Open Label inner"]').trigger('click');
    expect(group.emitted('update:path')).toBeUndefined();
  });

  it('opens a group from the list, puts focus on its first node, and leads back out', async () => {
    const page = await withList(true);
    const open = list(page).find<HTMLButtonElement>('button[aria-label="Open Label inner"]');
    expect(open.attributes('title')).toBe('Opens the group, to show the nodes it holds');
    open.element.focus();
    await open.trigger('click');
    expect(page.emitted('update:path')).toEqual([[['inner']]]);
    await page.setProps({ path: ['inner'] });
    await nextTick();
    expect(ids(list(page))).toEqual(['deep']);
    expect(document.activeElement).toBe(choose(list(page), 'deep').element);
    expect(list(page).find('[aria-current="location"]').text()).toBe('Label inner');
    await list(page).find('nav button').trigger('click');
    expect(page.emitted('update:path')!.at(-1)).toEqual([[]]);
  });

  it('puts focus on the end of the path when the group opened from the list holds no node', async () => {
    const page = await withList(true, {
      nodes: [node('bare', 'group', { nodes: [], wires: [] })],
    });
    const open = list(page).find<HTMLButtonElement>('button[aria-label="Open Label bare"]');
    open.element.focus();
    await open.trigger('click');
    await page.setProps({ path: ['bare'] });
    await nextTick();
    expect(document.activeElement).toBe(list(page).find('[aria-current="location"]').element);
  });

  it('leaves focus alone when a group opens in the network', async () => {
    const page = await withList(false);
    await page.setProps({ path: ['inner'] });
    await nextTick();
    expect(document.activeElement).toBe(document.body);
  });

  it('takes no focus from outside the editor when a group opens in the list', async () => {
    const page = await withList(true);
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();
    await page.setProps({ path: ['inner'] });
    await nextTick();
    expect(document.activeElement).toBe(outside);
  });

  it('keeps focus on the same node, and fits the network, as the forms swap', async () => {
    const fit = vi.fn<() => { x: number; y: number; zoom: number }>(() => ({
      x: 0,
      y: 0,
      zoom: 1,
    }));
    const page = await withList(true, { fitViewport: fit });
    fit.mockClear();
    const inList = choose(list(page), 'one').element;
    inList.focus();
    await swapTo('network');
    expect(fit).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(choose(network(page), 'one').element);
    await swapTo('list');
    expect(fit).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(inList);
    await swapTo('network', true);
    expect(document.activeElement).toBe(choose(network(page), 'one').element);
  });

  it('keeps the node while the window is away, and puts focus on it as the forms swap', async () => {
    const page = await withList(true);
    const inList = choose(list(page), 'one').element;
    inList.focus();
    // A switch to another window blurs the node with no related target, and leaves it focused.
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    inList.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    await swapTo('network');
    expect(document.activeElement).toBe(choose(network(page), 'one').element);
  });

  it('takes no focus from outside the editor as the forms swap', async () => {
    const page = await withList(true);
    choose(list(page), 'one').element.focus();
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();
    await swapTo('network');
    expect(document.activeElement).toBe(outside);
    choose(network(page), 'two').element.focus();
    // A click on the page's text outside the editor drops focus to the page.
    blurAll();
    await swapTo('list');
    expect(document.activeElement).toBe(document.body);
    page.find('[data-node-editor]').element.dispatchEvent(new FocusEvent('focusin'));
    await swapTo('network');
    expect(document.activeElement).toBe(document.body);
  });
});
