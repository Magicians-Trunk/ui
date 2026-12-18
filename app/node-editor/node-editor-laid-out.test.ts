import { mountSuspended } from '@nuxt/test-utils/runtime';
import { VueFlow } from '@vue-flow/core';
import type { Dimensions, ViewportTransform } from '@vue-flow/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import MagiciansNodeEditor from '../app/node-editor/MagiciansNodeEditor.vue';
import {
  MAP_SIZE,
  MUTED_NODE,
  MUTED_WIRE,
  NARROW_PANE,
  ZOOM_RANGE,
  toFlow,
} from '../app/node-editor/network.ts';
import type { EditorNode, EditorWire, NodeKind } from '../app/node-editor/types.ts';

/** A network that its app lays out: each node sits below the one it waits on. */
const KINDS: NodeKind[] = [
  {
    id: 'task',
    label: 'Task',
    form: 'step',
    inputs: [{ id: 'top', label: 'Top' }],
    outputs: [{ id: 'bottom', label: 'Bottom' }],
    flags: false,
  },
];
const task = (id: string, y: number, more: Partial<EditorNode> = {}): EditorNode => ({
  id,
  kind: 'task',
  label: `Task ${id}`,
  position: { x: 0, y },
  bypassed: false,
  displayed: false,
  ...more,
});
const NODES = [task('a', 0), task('b', 120), task('c', 240, { muted: true })];
const WIRES: EditorWire[] = [
  { id: 'a-b', from: { node: 'a', port: 'bottom' }, to: { node: 'b', port: 'top' } },
  { id: 'b-c', from: { node: 'b', port: 'bottom' }, to: { node: 'c', port: 'top' }, muted: true },
];
const FIT = { x: 10, y: 20, zoom: 0.25 };

const mounted: { unmount: () => void }[] = [];
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  for (const page of mounted.splice(0)) {
    page.unmount();
  }
});

/** happy-dom lays nothing out, so the pane gets the size and visibility a browser would measure. */
function measurePane(width: number, height: number) {
  vi.spyOn(HTMLElement.prototype, 'checkVisibility').mockReturnValue(true);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(height);
}

/** Gives the pane and each node a size, which Vue Flow hears as it starts to observe a node. */
function measureNodes(pane: Dimensions, node: Dimensions) {
  vi.spyOn(HTMLElement.prototype, 'checkVisibility').mockReturnValue(true);
  const sizeOf = (element: HTMLElement) =>
    element.classList.contains('vue-flow__node') ? node : pane;
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return sizeOf(this).width;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return sizeOf(this).height;
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly resized: (entries: { target: Element }[]) => void) {}
      observe(target: Element) {
        if (target.classList.contains('vue-flow__node')) {
          this.resized([{ target }]);
        }
      }
      unobserve() {}
      disconnect() {}
    },
  );
}

/**
 * Mounts the editor with the app's own node body and controls. Vue Flow says its pane is ready on
 * a timer a millisecond after it mounts, so the fake clock moves past it.
 */
async function laidOut(props: Record<string, unknown> = {}) {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
  const page = await mountSuspended(MagiciansNodeEditor, {
    props: {
      nodes: NODES,
      wires: WIRES,
      kinds: KINDS,
      rootLabel: 'Plan',
      direction: 'down',
      movable: false,
      ...props,
    },
    slots: {
      node: ({ node }: { node: EditorNode }) => h('a', { href: `#${node.id}` }, node.label),
      controls: () => h('button', { type: 'button', 'aria-label': 'Extra' }, 'Extra'),
    },
    attachTo: document.body,
  });
  mounted.push(page);
  vi.advanceTimersByTime(1);
  await nextTick();
  return page;
}
type Page = Awaited<ReturnType<typeof laidOut>>;
const button = (page: Page, name: string) => page.find(`button[aria-label="${name}"]`);
const viewport = (page: Page) =>
  page.find('.vue-flow__transformationpane').attributes('style') ?? '';
const fitted = ({ x, y, zoom }: typeof FIT) => `translate(${x}px,${y}px) scale(${zoom})`;

describe('a network its app lays out', () => {
  it("draws each node's body as the app gives it, and keeps the editor's ports", async () => {
    const page = await laidOut();
    const a = page.find('[data-node="a"]');
    expect(a.find('a').text()).toBe('Task a');
    expect(a.find('[data-choose]').exists()).toBe(false);
    // The body keeps no look of the editor's own, only the pointer for its controls.
    expect(a.classes()).toEqual(['pointer-events-auto']);
    expect(a.find('button[aria-label="Top of Task a"]').exists()).toBe(true);
    expect(a.find('button[aria-label="Bottom of Task a"]').exists()).toBe(true);
  });

  it('keeps each node where the app put it', async () => {
    const page = await laidOut();
    expect(page.findComponent(VueFlow).props('nodesDraggable')).toBe(false);
  });

  it('zooms as far as the app says, or as far as the editor does', async () => {
    const page = await laidOut({ minZoom: 0.04, maxZoom: 3 });
    expect(page.findComponent(VueFlow).props()).toMatchObject({ minZoom: 0.04, maxZoom: 3 });
    const plain = await laidOut();
    expect(plain.findComponent(VueFlow).props()).toMatchObject({
      minZoom: ZOOM_RANGE.min,
      maxZoom: ZOOM_RANGE.max,
    });
  });

  it("fits by the app's layout when ready, on Fit, when a group opens and with each new fit", async () => {
    measurePane(1200, 600);
    const fit = vi.fn<(pane: Dimensions) => ViewportTransform>(() => FIT);
    const page = await laidOut({ fitViewport: fit });
    expect(fit).toHaveBeenCalledWith(expect.objectContaining({ width: 1200, height: 600 }));
    expect(viewport(page)).toContain(fitted(FIT));
    expect(page.findComponent(VueFlow).props('fitViewOnInit')).toBe(false);
    await button(page, 'Zoom in').trigger('click');
    expect(viewport(page)).not.toContain(fitted(FIT));
    await button(page, 'Fit the network').trigger('click');
    expect(viewport(page)).toContain(fitted(FIT));
    const next = { x: 1, y: 2, zoom: 0.5 };
    await page.setProps({ fitViewport: () => next });
    await nextTick();
    expect(viewport(page)).toContain(fitted(next));
    await button(page, 'Zoom in').trigger('click');
    await page.setProps({ path: ['b'] });
    await nextTick();
    expect(viewport(page)).toContain(fitted(next));
  });

  it('fits every node of a long network in a narrow pane, where the app gives no layout', async () => {
    const pane = { width: 400, height: 360 };
    const node = { width: 220, height: 80 };
    measureNodes(pane, node);
    const steps = Array.from({ length: 8 }, (_, at) =>
      task(`step-${at}`, 0, { position: { x: at * 240, y: 0 } }),
    );
    const page = await laidOut({ nodes: steps, wires: [] });
    await button(page, 'Fit the network').trigger('click');
    const read = (part: RegExp) => Number(part.exec(viewport(page))![1]);
    const x = read(/translate\(([-\d.]+)px/);
    const zoom = read(/scale\(([\d.]+)\)/);
    const right = steps.at(-1)!.position.x + node.width;
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + right * zoom).toBeLessThanOrEqual(pane.width);
  });

  it("adds the app's controls after the zoom buttons", async () => {
    const page = await laidOut();
    const controls = page.findAll('.vue-flow__panel.top.right button');
    expect(controls.map((control) => control.attributes('aria-label'))).toEqual([
      'Zoom in',
      'Zoom out',
      'Fit the network',
      'Extra',
    ]);
  });

  it('draws muted nodes and wires muted', () => {
    const { nodes, edges } = toFlow({ nodes: NODES, wires: WIRES }, KINDS);
    expect(nodes.map((node) => node.class)).toEqual([undefined, undefined, MUTED_NODE]);
    expect(edges.map((edge) => edge.class)).toEqual([undefined, MUTED_WIRE]);
  });

  it('refuses the press that takes off the wires at an input port, where the app says why', async () => {
    const why = 'The details of a task remove what it waits on.';
    const page = await laidOut({ unwireRefusal: why });
    const top = button(page, 'Top of Task b');
    expect(top.attributes()).toMatchObject({ 'aria-disabled': 'true', title: why });
    await top.trigger('click');
    expect(page.emitted('disconnect')).toBeUndefined();
    expect(button(page, 'Top of Task a').attributes('title')).toBe(
      'No wire is started. Press an output port first.',
    );
  });

  it('keeps an Escape that ends a wire from closing anything else', async () => {
    const page = await laidOut();
    const heard = vi.fn<(event: KeyboardEvent) => void>();
    document.addEventListener('keydown', heard);
    const escape = () => page.find('[data-node-editor]').trigger('keydown', { key: 'Escape' });
    await button(page, 'Bottom of Task a').trigger('click');
    await escape();
    expect(button(page, 'Bottom of Task a').attributes('aria-pressed')).toBe('false');
    expect(heard).not.toHaveBeenCalled();
    await escape();
    expect(heard).toHaveBeenCalledOnce();
    document.removeEventListener('keydown', heard);
  });

  it('halves the map in a narrow pane, so it leaves the labels in view', async () => {
    measurePane(NARROW_PANE + 1, 600);
    const wide = await laidOut();
    expect(wide.find('.vue-flow__minimap svg').attributes()).toMatchObject({
      width: String(MAP_SIZE.wide.width),
      height: String(MAP_SIZE.wide.height),
    });
    wide.unmount();
    measurePane(NARROW_PANE - 1, 600);
    const narrow = await laidOut();
    expect(narrow.find('.vue-flow__minimap svg').attributes()).toMatchObject({
      width: String(MAP_SIZE.narrow.width),
      height: String(MAP_SIZE.narrow.height),
    });
  });
});
