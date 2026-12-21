import { mountSuspended } from '@nuxt/test-utils/runtime';
import { VueFlow } from '@vue-flow/core';
import type { Dimensions, Node } from '@vue-flow/core';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import type { VNode } from 'vue';
import MagiciansNodeEditor from './MagiciansNodeEditor.vue';
import { GROUP_PAD, layOut } from './expand.ts';
import { KEY_STEP, toFlow } from './network.ts';
import type { EditorNode, EditorWire, NodeKind } from './types.ts';

/** A rem in pixels, as the test page draws it. */
const REM = 16;
/** The room round a grown group's nodes, in pixels, at that rem. */
const PAD = GROUP_PAD * REM;

const port = (id: string, label: string) => ({ id, label });
const KINDS: NodeKind[] = [
  {
    id: 'step',
    label: 'Step',
    form: 'step',
    inputs: [port('in', 'Input')],
    outputs: [port('out', 'Output')],
    flags: false,
  },
  {
    id: 'group',
    label: 'Group',
    form: 'group',
    inputs: [port('in', 'Input')],
    outputs: [port('out', 'Output')],
    flags: false,
  },
];
const node = (id: string, kind: string, x: number, y: number, more: Partial<EditorNode> = {}) => ({
  id,
  kind,
  label: `Label ${id}`,
  position: { x, y },
  bypassed: false,
  displayed: false,
  ...more,
});
const wire = (from: string, to: string): EditorWire => ({
  id: `${from}-${to}`,
  from: { node: from, port: 'out' },
  to: { node: to, port: 'in' },
});

/** A network that runs down: a group with a node above it, one beside it and two below it. */
const NODES: EditorNode[] = [
  node('above', 'step', 0, 0),
  node('group', 'group', 0, 100, {
    nodes: [node('first', 'step', 0, 0), node('second', 'step', 0, 100)],
    wires: [wire('first', 'second')],
  }),
  node('beside', 'step', 300, 100),
  node('below', 'step', 0, 200),
  node('corner', 'step', 300, 300),
];
const WIRES = [wire('above', 'group'), wire('group', 'below')];

/** The size every node measures at, before it grows. */
const HEAD: Dimensions = { width: 200, height: 50 };
const headsOf = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, HEAD]));
const EVERY_HEAD = headsOf('above', 'group', 'beside', 'below', 'corner', 'first', 'second');

/** The room under the group's head: its two nodes, 100 apart, with the pad round them. */
const ROOM = { width: HEAD.width + 2 * PAD, height: 100 + HEAD.height + 2 * PAD };
/** How far the group's card grows wider. */
const WIDER = ROOM.width - HEAD.width;
/** Where the group's own corner sits inside its card, from which the nodes it holds sit. */
const INTO = { x: PAD, y: HEAD.height + PAD };

/** Each node's id and position, in the order the flow draws them. */
const places = (nodes: Node[]) => nodes.map(({ id, position }) => [id, position]);

describe('a group that expands in place, as the editor lays it out', () => {
  const network = { nodes: NODES, wires: WIRES };
  const laidOut = (open: string[], heads = EVERY_HEAD, order: string[] = []) =>
    layOut(network, { kinds: KINDS, order, open, heads, pad: PAD });
  const at = (laid: ReturnType<typeof laidOut>, id: string) =>
    laid.nodes.find((each) => each.id === id)!;

  it('draws the network as it is, where no group is expanded', () => {
    const laid = laidOut([]);
    expect(places(laid.nodes)).toEqual(places(toFlow(network, KINDS).nodes));
    expect(laid.nodes.every(({ data }) => data!.grown === undefined)).toBe(true);
  });

  it('grows the group to hold its nodes, and moves the nodes right of it and below it aside', () => {
    const laid = laidOut(['group']);
    expect(at(laid, 'group').data!.grown).toEqual({ width: ROOM.width, height: ROOM.height });
    expect(places(laid.nodes)).toEqual([
      ['above', { x: 0, y: 0 }],
      ['group', { x: 0, y: 100 }],
      ['first', INTO],
      ['second', { x: INTO.x, y: INTO.y + 100 }],
      ['beside', { x: 300 + WIDER, y: 100 }],
      ['below', { x: 0, y: 200 + ROOM.height }],
      ['corner', { x: 300 + WIDER, y: 300 + ROOM.height }],
    ]);
    expect(at(laid, 'first').parentNode).toBe('group');
    expect(at(laid, 'first').data!.offset).toEqual(INTO);
    expect(at(laid, 'corner').data!.offset).toEqual({ x: WIDER, y: ROOM.height });
    expect(laid.edges.map(({ id, zIndex }) => [id, zIndex])).toEqual([
      ['above-group', undefined],
      ['group-below', undefined],
      ['first-second', 1],
    ]);
    expect(laid.wires.map(({ id }) => id)).toEqual(['above-group', 'group-below', 'first-second']);
    expect(laid.holders.get('first')!.holder).toBe('group');
    expect(laid.holders.get('beside')!.holder).toBeUndefined();
  });

  it('puts the nodes inside a group in the order given, after the group', () => {
    const laid = laidOut(['group'], EVERY_HEAD, ['second', 'first']);
    expect(laid.nodes.map(({ id }) => id)).toEqual([
      'above',
      'group',
      'second',
      'first',
      'beside',
      'below',
      'corner',
    ]);
  });

  it('keeps each node inside a group where it sits from the group corner', () => {
    const away = {
      nodes: [node('group', 'group', 0, 0, { nodes: [node('only', 'step', 60, 40)] })],
      wires: [],
    };
    const laid = layOut(away, {
      kinds: KINDS,
      order: [],
      open: ['group'],
      heads: headsOf('group', 'only'),
      pad: PAD,
    });
    expect(places(laid.nodes)).toEqual([
      ['group', { x: 0, y: 0 }],
      ['only', { x: INTO.x + 60, y: INTO.y + 40 }],
    ]);
    expect(laid.nodes[0]!.data!.grown).toEqual({
      width: 60 + HEAD.width + 2 * PAD,
      height: 40 + HEAD.height + 2 * PAD,
    });
  });

  it('grows the room left and up for a node past the group corner, and keeps the others in place', () => {
    const past = {
      nodes: [
        node('group', 'group', 0, 0, {
          nodes: [node('left', 'step', -50, -20), node('stays', 'step', 0, 0)],
        }),
      ],
      wires: [],
    };
    const laid = layOut(past, {
      kinds: KINDS,
      order: [],
      open: ['group'],
      heads: headsOf('group', 'left', 'stays'),
      pad: PAD,
    });
    expect(places(laid.nodes)).toEqual([
      ['group', { x: 0, y: 0 }],
      ['left', INTO],
      ['stays', { x: INTO.x + 50, y: INTO.y + 20 }],
    ]);
    expect(laid.nodes[0]!.data!.grown).toEqual({
      width: 50 + HEAD.width + 2 * PAD,
      height: 20 + HEAD.height + 2 * PAD,
    });
  });

  it('grows a group only once the editor knows the size of its head, and holds its nodes at once', () => {
    const laid = laidOut(['group'], headsOf('first', 'second'));
    expect(laid.nodes.map(({ id }) => id)).toEqual(['above', 'group', 'beside', 'below', 'corner']);
    expect(laid.edges.map(({ id }) => id)).toEqual(['above-group', 'group-below']);
    expect(laid.wires.map(({ id }) => id)).toEqual(['above-group', 'group-below', 'first-second']);
    expect(laid.holders.get('first')!.holder).toBe('group');
  });

  it('holds the nodes of a group inside a group whose heads it does not know yet', () => {
    const nested = {
      nodes: [
        node('outer', 'group', 0, 0, {
          nodes: [node('inner', 'group', 0, 0, { nodes: [node('deep', 'step', 0, 0)] })],
        }),
      ],
      wires: [],
    };
    const laid = layOut(nested, {
      kinds: KINDS,
      order: [],
      open: ['outer', 'inner'],
      heads: {},
      pad: PAD,
    });
    expect(laid.nodes.map(({ id }) => id)).toEqual(['outer']);
    expect(laid.holders.get('inner')!.holder).toBe('outer');
    expect(laid.holders.get('deep')!.holder).toBe('inner');
  });

  it('moves a node under the group only down, and one beside its head only right', () => {
    const around = {
      nodes: [
        node('group', 'group', 0, 100, { nodes: [node('first', 'step', 0, 0)] }),
        node('under', 'step', HEAD.width - 1, 100 + HEAD.height),
        node('level', 'step', HEAD.width, 100 + HEAD.height - 1),
      ],
      wires: [],
    };
    const laid = layOut(around, {
      kinds: KINDS,
      order: [],
      open: ['group'],
      heads: headsOf('group', 'first', 'under', 'level'),
      pad: PAD,
    });
    const room = HEAD.height + 2 * PAD;
    expect(places(laid.nodes)).toEqual([
      ['group', { x: 0, y: 100 }],
      ['first', INTO],
      ['under', { x: HEAD.width - 1, y: 100 + HEAD.height + room }],
      ['level', { x: HEAD.width + 2 * PAD, y: 100 + HEAD.height - 1 }],
    ]);
  });

  it('grows a group inside a group, and an empty group to its pad', () => {
    const nested = {
      nodes: [
        node('outer', 'group', 0, 0, {
          nodes: [node('inner', 'group', 0, 0, { nodes: [node('deep', 'step', 0, 0)] })],
        }),
        node('empty', 'group', 400, 0, { nodes: [] }),
      ],
      wires: [],
    };
    const heads = headsOf('outer', 'inner', 'deep', 'empty');
    const laid = layOut(nested, {
      kinds: KINDS,
      order: [],
      open: ['outer', 'inner', 'empty'],
      heads,
      pad: PAD,
    });
    const inner = { width: HEAD.width + 2 * PAD, height: HEAD.height + 2 * PAD };
    expect(laid.nodes.map(({ id, parentNode, position }) => [id, parentNode, position])).toEqual([
      ['outer', undefined, { x: 0, y: 0 }],
      ['inner', 'outer', INTO],
      ['deep', 'inner', INTO],
      // Right of the outer group, which grows wider round the inner one.
      ['empty', undefined, { x: 400 + inner.width + 2 * PAD - HEAD.width, y: 0 }],
    ]);
    expect(laid.nodes.find(({ id }) => id === 'outer')!.data!.grown).toEqual({
      width: inner.width + 2 * PAD,
      height: HEAD.height + inner.height + 2 * PAD,
    });
    expect(laid.nodes.find(({ id }) => id === 'empty')!.data!.grown).toEqual({
      width: HEAD.width,
      height: 2 * PAD,
    });
  });
});

/** A size observer of the nodes, which a test runs as the browser would on a resize. */
interface Observer {
  /** Tells the observer of a new size of every node that it observes. */
  measure: () => void;
  observed: Set<Element>;
  /** The nodes whose first size the browser has not delivered yet. */
  unmeasured: Set<Element>;
  resized: ResizeObserverCallback;
}
/** The nodes' size observers. */
const observers = new Set<Observer>();
/** Delivers a size of each element to an observer, all at once, as the browser does. */
const deliver = (resized: ResizeObserverCallback, targets: Set<Element>) =>
  Reflect.apply(resized, undefined, [[...targets].map((target) => ({ target }))]);
/** The size that the nodes measure at, as the browser lays them out. */
let size: Dimensions = HEAD;
/** The size of a node that measures at its own, by its id. */
let sizes: Record<string, Dimensions> = {};
/** The height of the frame round a node's card, by its id: none for a node it doesn't name. */
let borders: Record<string, number> = {};
/** The size that an element measures at: its node's. */
const sizeOf = (element: HTMLElement) =>
  sizes[element.closest('[data-node]')?.getAttribute('data-node') ?? ''] ?? size;
/** The frame round an element, where it is a node's card. */
const borderOf = (element: HTMLElement) => borders[element.dataset.node ?? ''] ?? 0;

beforeEach(() => {
  size = HEAD;
  sizes = {};
  borders = {};
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly kept: Observer;
      constructor(resized: ResizeObserverCallback) {
        const observed = new Set<Element>();
        const measure = () => deliver(resized, observed);
        this.kept = { measure, observed, unmeasured: new Set(), resized };
      }
      observe(element: HTMLElement) {
        // Only the nodes' own observers: Vue Flow keeps its own for its pane and its nodes.
        if (element.dataset.nodeHead !== undefined) {
          observers.add(this.kept);
          this.kept.observed.add(element);
          this.kept.unmeasured.add(element);
        }
      }
      unobserve(element: HTMLElement) {
        this.kept.observed.delete(element);
        this.kept.unmeasured.delete(element);
      }
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return sizeOf(this).width;
  });
  // A card's frame counts in its own height, and not in the room inside it.
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return sizeOf(this).height + borderOf(this);
  });
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return sizeOf(this).height;
  });
});

const mounted: { unmount: () => void }[] = [];
afterEach(() => {
  for (const page of mounted.splice(0)) {
    page.unmount();
  }
  observers.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.documentElement.style.fontSize = '';
  document.body.replaceChildren();
});

/** A body that the test's app draws for each node. */
type Body = (scope: { node: EditorNode }) => VNode;

async function editor(props: Record<string, unknown> = {}, slots: { node?: Body } = {}) {
  const page = await mountSuspended(MagiciansNodeEditor, {
    props: {
      nodes: NODES,
      wires: WIRES,
      kinds: KINDS,
      rootLabel: 'Network',
      direction: 'down',
      expandInPlace: true,
      ...props,
    },
    slots,
    attachTo: document.body,
  });
  mounted.push(page);
  await frames();
  return page;
}

/**
 * Draws frames as the browser does: after it lays out the nodes that are new, it delivers each
 * one's first size, which can grow a group and draw the nodes it holds as new nodes in turn. It
 * delivers none of a node that the editor stopped to observe before its first size.
 */
async function frames() {
  // Vue Flow takes a new set of nodes on the tick after the one where its own nodes change.
  await nextTick();
  await nextTick();
  const waiting = [...observers].filter(({ unmeasured }) => unmeasured.size > 0);
  for (const { resized, unmeasured } of waiting) {
    const first = new Set(unmeasured);
    unmeasured.clear();
    deliver(resized, first);
  }
  if (waiting.length > 0) {
    await frames();
  }
}
type Page = Awaited<ReturnType<typeof editor>>;
const button = (page: Page, name: string) => page.find(`button[aria-label="${name}"]`);
const emitted = (page: Page, event: string) => page.emitted(event) ?? [];
const choose = (page: Page, id: string) => page.find(`[data-node="${id}"] [data-choose]`);
/** Where the flow draws each node, as the editor gives it to Vue Flow. */
const drawnAt = (page: Page, id: string) =>
  page
    .findComponent(VueFlow)
    .props('nodes')!
    .find((each: Node) => each.id === id)!.position;

describe('MagiciansNodeEditor, where groups expand in place', () => {
  it('expands a group in place with its button, and collapses it with the same button', async () => {
    const page = await editor();
    const toggle = button(page, 'Nodes in Label group');
    expect(toggle.attributes()).toMatchObject({
      'aria-expanded': 'false',
      title: 'Expands the group in place, to show the nodes it holds',
    });
    expect(page.find('[data-node="first"]').exists()).toBe(false);
    await toggle.trigger('click');
    expect(emitted(page, 'update:expanded')).toEqual([[['group']]]);

    await page.setProps({ expanded: ['group'] });
    await frames();
    expect(toggle.attributes()).toMatchObject({
      'aria-expanded': 'true',
      title: 'Collapses the group back to one node',
    });
    expect(page.find('[data-node="group"]').attributes('style')).toContain(
      `width: ${ROOM.width}px`,
    );
    expect(page.find('[data-node="group"] [data-room]').attributes()).toMatchObject({
      class: 'border-t border-default',
      style: `height: ${ROOM.height}px;`,
    });
    expect(choose(page, 'first').exists()).toBe(true);
    expect(button(page, 'Input of Label second').attributes('title')).toBe(
      'Takes off the wire from Label first',
    );
    await toggle.trigger('click');
    expect(emitted(page, 'update:expanded').at(-1)).toEqual([[]]);
  });

  it('moves a node inside a grown group, and one moved aside, from its own position', async () => {
    const page = await editor({ expanded: ['group'] });
    const flow = page.findComponent(VueFlow);
    flow.vm.$emit('nodeDragStop', { node: { id: 'first', position: { x: 20, y: 70 } } });
    flow.vm.$emit('nodeDragStop', {
      node: { id: 'below', position: { x: 0, y: 200 + ROOM.height + 5 } },
    });
    await choose(page, 'first').trigger('keydown', { key: 'ArrowDown', altKey: true });
    expect(emitted(page, 'move')).toEqual([
      ['first', { x: 20 - INTO.x, y: 70 - INTO.y }],
      ['below', { x: 0, y: 205 }],
      ['first', { x: 0, y: KEY_STEP }],
    ]);
  });

  it('keeps a group’s only node where the person dragged it', async () => {
    const lone = [node('group', 'group', 0, 0, { nodes: [node('only', 'step', 0, 0)] })];
    const page = await editor({ nodes: lone, wires: [], expanded: ['group'] });
    page.findComponent(VueFlow).vm.$emit('nodeDragStop', {
      node: { id: 'only', position: { x: INTO.x + 40, y: INTO.y + 30 } },
    });
    expect(emitted(page, 'move')).toEqual([['only', { x: 40, y: 30 }]]);
    await page.setProps({
      nodes: [{ ...lone[0]!, nodes: [node('only', 'step', 40, 30)] }],
    });
    expect(drawnAt(page, 'only')).toEqual({ x: INTO.x + 40, y: INTO.y + 30 });
  });

  it('moves Tab from the group through the nodes it holds in the order given, then on', async () => {
    const page = await editor({
      expanded: ['group'],
      order: ['above', 'group', 'second', 'first', 'beside', 'below', 'corner'],
    });
    expect(page.findAll('[data-node]').map((each) => each.attributes('data-node'))).toEqual([
      'above',
      'group',
      'second',
      'first',
      'beside',
      'below',
      'corner',
    ]);
  });

  it('keeps its own wires each time Vue Flow checks them again, read only too', async () => {
    const page = await editor({ expanded: ['group'], readOnly: 'The project is read only.' });
    await page.setProps({ wires: [...WIRES] });
    expect(page.findComponent(VueFlow).vm.edges.map(({ id }) => id)).toEqual([
      'above-group',
      'group-below',
      'first-second',
    ]);
  });

  it('refuses a wire between a node in a group and one outside it', async () => {
    const page = await editor({ expanded: ['group'] });
    await button(page, 'Output of Label above').trigger('click');
    expect(button(page, 'Input of Label first').attributes('title')).toBe(
      'A wire cannot join nodes in different groups.',
    );
    page.findComponent(VueFlow).vm.$emit('connect', {
      source: 'second',
      sourceHandle: 'out',
      target: 'below',
      targetHandle: 'in',
    });
    expect(emitted(page, 'connect')).toEqual([]);
  });

  it('lets go of the chosen nodes a group hides as it collapses, and ends a wire from one', async () => {
    const page = await editor({
      expanded: ['group'],
      chooseSeveral: true,
      selected: 'first',
      also: ['second', 'beside'],
    });
    await button(page, 'Output of Label first').trigger('click');
    await button(page, 'Nodes in Label group').trigger('click');
    expect(emitted(page, 'update:selected')).toEqual([[undefined]]);
    expect(emitted(page, 'update:also')).toEqual([[['beside']]]);
    expect(button(page, 'Input of Label below').attributes('title')).toBe(
      'Takes off the wire from Label group',
    );
  });

  it('lets go of the nodes a group hid as the app collapses it, or turns expand in place off', async () => {
    const chosen = { chooseSeveral: true, selected: 'first', also: ['second', 'beside'] };
    for (const off of [{ expanded: [] }, { expandInPlace: false }]) {
      const page = await editor({ expanded: ['group'], ...chosen });
      await button(page, 'Output of Label first').trigger('click');
      await page.setProps(off);
      expect(emitted(page, 'update:selected')).toEqual([[undefined]]);
      expect(emitted(page, 'update:also')).toEqual([[['beside']]]);
      expect(button(page, 'Input of Label below').attributes('title')).toBe(
        'Takes off the wire from Label group',
      );
    }
  });

  it('lets go of the chosen node and the wire start as a group opens to its own network', async () => {
    const page = await editor({ expandInPlace: false, selected: 'group' });
    await button(page, 'Output of Label above').trigger('click');
    await page.setProps({ path: ['group'] });
    expect(emitted(page, 'update:selected')).toEqual([[undefined]]);
    await page.setProps({ selected: 'first', path: ['group'] });
    await button(page, 'Output of Label first').trigger('click');
    await page.setProps({ path: [] });
    expect(emitted(page, 'update:selected')).toEqual([[undefined], [undefined]]);
    expect(button(page, 'Input of Label below').attributes('title')).toBe(
      'Takes off the wire from Label group',
    );
  });

  it('lets go of the nodes and the wire start that the app takes out', async () => {
    const page = await editor({
      chooseSeveral: true,
      selected: 'beside',
      also: ['corner', 'below'],
    });
    await button(page, 'Output of Label beside').trigger('click');
    await page.setProps({
      nodes: NODES.filter(({ id }) => id !== 'beside' && id !== 'corner'),
    });
    expect(emitted(page, 'update:selected')).toEqual([[undefined]]);
    expect(emitted(page, 'update:also')).toEqual([[['below']]]);
    expect(button(page, 'Input of Label below').attributes('title')).toBe(
      'Takes off the wire from Label group',
    );
  });

  it('keeps the chosen nodes the network still draws as a group expands', async () => {
    const page = await editor({ chooseSeveral: true, selected: 'above', also: ['beside'] });
    await page.setProps({ expanded: ['group'] });
    await frames();
    expect(emitted(page, 'update:selected')).toEqual([]);
    expect(emitted(page, 'update:also')).toEqual([]);
  });

  it('chooses a node alone on Shift-click where the node chosen sits in another network', async () => {
    const page = await editor({ expanded: ['group'], chooseSeveral: true, selected: 'above' });
    await choose(page, 'first').trigger('click', { shiftKey: true });
    expect(emitted(page, 'update:selected')).toEqual([['first']]);
    expect(emitted(page, 'update:also')).toEqual([]);
    await page.setProps({ selected: 'first' });
    await choose(page, 'second').trigger('click', { shiftKey: true });
    expect(emitted(page, 'update:also')).toEqual([[['second']]]);
  });

  it('keeps the button of a group the person cannot use, disabled with why', async () => {
    const unavailable = 'This group is locked.';
    const page = await editor({
      nodes: NODES.map((each) => (each.id === 'group' ? { ...each, unavailable } : each)),
    });
    const toggle = button(page, 'Nodes in Label group');
    expect(toggle.attributes()).toMatchObject({ 'aria-disabled': 'true', title: unavailable });
    await toggle.trigger('click');
    expect(emitted(page, 'update:expanded')).toEqual([]);
  });

  it('measures a node again only when its size changes, and keeps a grown group’s width', async () => {
    const page = await editor({ expanded: ['group'] });
    expect(drawnAt(page, 'beside')).toEqual({ x: 300 + WIDER, y: 100 });
    for (const observer of observers) {
      observer.measure();
    }
    await frames();
    expect(drawnAt(page, 'beside')).toEqual({ x: 300 + WIDER, y: 100 });
    size = { width: HEAD.width + 40, height: HEAD.height };
    for (const observer of observers) {
      observer.measure();
    }
    await frames();
    expect(page.find('[data-node="group"]').attributes('style')).toContain(
      `width: ${ROOM.width + 40}px`,
    );
    // The group's head kept its own size while grown, so the card grew 40 wider than it.
    expect(drawnAt(page, 'beside')).toEqual({ x: 300 + WIDER + 40, y: 100 });
    page.unmount();
    mounted.splice(0);
    expect([...observers].map(({ observed }) => observed.size)).toEqual([0]);
  });

  it('measures a grown group’s head again as it grows taller, and moves its nodes under it', async () => {
    const page = await editor({ expanded: ['group'] });
    const taller = HEAD.height + 30;
    sizes = { group: { width: ROOM.width + 99, height: taller } };
    for (const observer of observers) {
      observer.measure();
    }
    await frames();
    expect(page.find('[data-node="group"]').attributes('style')).toContain(
      `width: ${ROOM.width}px`,
    );
    expect(drawnAt(page, 'first')).toEqual({ x: INTO.x, y: taller + PAD });
    expect(drawnAt(page, 'below')).toEqual({ x: 0, y: 200 + ROOM.height });
  });

  it('counts the frame round a grown group’s card in the height of its head', async () => {
    const frame = 2;
    borders = { group: frame };
    const page = await editor({ expanded: ['group'] });
    for (const observer of observers) {
      observer.measure();
    }
    await frames();
    expect(drawnAt(page, 'first')).toEqual({ x: INTO.x, y: HEAD.height + frame + PAD });
  });

  it('keeps a grown group as it is when it measures 0 high, as a hidden form does', async () => {
    const page = await editor({ expanded: ['group'] });
    size = { width: 0, height: 0 };
    for (const observer of observers) {
      observer.measure();
    }
    await frames();
    expect(page.find('[data-node="group"] [data-room]').attributes('style')).toBe(
      `height: ${ROOM.height}px;`,
    );
    expect(drawnAt(page, 'first')).toEqual(INTO);
    expect(drawnAt(page, 'below')).toEqual({ x: 0, y: 200 + ROOM.height });
  });

  it('measures a node afresh when it comes back after the app took it out', async () => {
    const page = await editor({ expanded: ['group'] });
    await page.setProps({ nodes: NODES.filter(({ id }) => id !== 'group'), wires: [] });
    await frames();
    size = { width: HEAD.width, height: HEAD.height + 30 };
    await page.setProps({ nodes: NODES, wires: WIRES });
    await nextTick();
    await nextTick();
    expect(page.find('[data-room]').exists()).toBe(false);
    await frames();
    expect(drawnAt(page, 'first')).toEqual({ x: INTO.x, y: HEAD.height + 30 + PAD });
  });

  it('takes no size from a node that measures 0 by 0, as a hidden form does', async () => {
    size = { width: 0, height: 0 };
    const page = await editor({ expanded: ['group'] });
    expect(page.find('[data-room]').exists()).toBe(false);
    expect(choose(page, 'first').exists()).toBe(false);
  });

  it('pads the room round a grown group in rem, as the page draws a rem', async () => {
    document.documentElement.style.fontSize = '20px';
    const page = await editor({ expanded: ['group'] });
    expect(page.find('[data-node="group"]').attributes('style')).toContain(
      `width: ${HEAD.width + 2 * GROUP_PAD * 20}px`,
    );
  });

  it('draws the room under a body that its app draws as a card of its own', async () => {
    const page = await editor(
      { expanded: ['group'] },
      { node: ({ node: shown }: { node: EditorNode }) => h('span', shown.label) },
    );
    expect(page.find('[data-node="group"] [data-room]').classes()).toContain('rounded-b-lg');
  });

  it('measures no node where groups open to their own network', async () => {
    const page = await editor({ expandInPlace: false });
    expect(observers.size).toBe(0);
    expect(button(page, 'Open Label group').attributes('aria-expanded')).toBeUndefined();
  });

  it('measures the nodes once the app turns expand in place on, and stops when it turns it off', async () => {
    const page = await editor({ expandInPlace: false, expanded: ['group'] });
    expect(observers.size).toBe(0);
    await page.setProps({ expandInPlace: true });
    await frames();
    expect(observers.size).toBe(1);
    expect(page.find('[data-node="group"] [data-room]').exists()).toBe(true);
    await page.setProps({ expandInPlace: false });
    await nextTick();
    expect([...observers].map(({ observed }) => observed.size)).toEqual([0]);
    expect(page.find('[data-room]').exists()).toBe(false);
  });
});

const list = (page: Page) => page.find('[data-editor-form$="-list"]');
/** The editor in its list form, where the network hides and its nodes measure 0 by 0. */
function withList(props: Record<string, unknown> = {}) {
  size = { width: 0, height: 0 };
  return editor({ listBelow: 40, order: ['above', 'group', 'second', 'first'], ...props });
}
/** A choose button in the list form. */
const listed = (page: Page, id: string) => list(page).find(`[data-node="${id}"] [data-choose]`);

describe('MagiciansNodeEditor’s list form, where groups expand in place', () => {
  it('lists the nodes of an expanded group under it, indented, in the order given', async () => {
    const page = await withList();
    const toggle = list(page).find('button[aria-label="Nodes in Label group"]');
    expect(list(page).find('ol[aria-label="Nodes in Label group"]').exists()).toBe(false);
    await toggle.trigger('click');
    expect(emitted(page, 'update:expanded')).toEqual([[['group']]]);
    await page.setProps({ expanded: ['group'] });
    await frames();
    const held = list(page).find('ol[aria-label="Nodes in Label group"]');
    expect(held.classes()).toContain('ps-4');
    expect(held.findAll('[data-node]').map((each) => each.attributes('data-node'))).toEqual([
      'second',
      'first',
    ]);
    expect(
      list(page)
        .findAll('[data-node]')
        .map((each) => each.attributes('data-node')),
    ).toEqual(['above', 'group', 'second', 'first', 'beside', 'below', 'corner']);
    await toggle.trigger('click');
    expect(emitted(page, 'update:expanded').at(-1)).toEqual([[]]);
  });

  it('collapses a group inside a group, and lets go of the node it hid', async () => {
    const nested = [
      node('outer', 'group', 0, 0, {
        nodes: [node('inner', 'group', 0, 0, { nodes: [node('deep', 'step', 0, 0)] })],
      }),
    ];
    const page = await withList({
      nodes: nested,
      wires: [],
      expanded: ['outer', 'inner'],
      selected: 'deep',
    });
    await list(page).find('button[aria-label="Nodes in Label inner"]').trigger('click');
    expect(emitted(page, 'update:expanded')).toEqual([[['outer']]]);
    await page.setProps({ expanded: ['outer'] });
    expect(emitted(page, 'update:selected')).toEqual([[undefined]]);
    expect(list(page).find('[data-node="deep"]').exists()).toBe(false);
  });

  it('chooses a node alone on Shift-click across an expanded group', async () => {
    const page = await withList({ expanded: ['group'], chooseSeveral: true, selected: 'above' });
    await listed(page, 'first').trigger('click', { shiftKey: true });
    expect(emitted(page, 'update:selected')).toEqual([['first']]);
    expect(emitted(page, 'update:also')).toEqual([]);
    await page.setProps({ selected: 'first' });
    await listed(page, 'second').trigger('click', { shiftKey: true });
    expect(emitted(page, 'update:also')).toEqual([[['second']]]);
  });

  it('names every control of the nested list, and nests none in another, by axe', async () => {
    const page = await withList({ expanded: ['group'] });
    const { violations } = await axe.run(list(page).element, {
      runOnly: {
        type: 'rule',
        values: ['button-name', 'nested-interactive', 'aria-allowed-attr', 'list', 'listitem'],
      },
    });
    expect(violations.map(({ id }) => id)).toEqual([]);
  });
});
