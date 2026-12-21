import { VueFlow } from '@vue-flow/core';
import axe from 'axe-core';
import { describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import {
  BOX,
  PANE,
  REM,
  drawn,
  stagedEditor,
  useStagedPages,
  viewport,
} from '../../test/staged-editor.ts';
import type { Page } from '../../test/staged-editor.ts';
import NodeEditorChoose from './NodeEditorChoose.vue';
import { FAR_ZOOM, STAGE_ROOM } from './stage-layout.ts';
import { TITLE_LINE, headingSize, titleSize } from './title-fit.ts';
import type { EditorNode, EditorWire, NodeKind, NodeSettings } from './types.ts';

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
  { id: 'stage', label: 'Stage', form: 'group', inputs: [], outputs: [], flags: false },
  {
    id: 'part',
    label: 'Part',
    form: 'group',
    inputs: [port('in', 'Input')],
    outputs: [port('out', 'Output')],
    flags: false,
  },
];
const step = (id: string, more: Partial<EditorNode> = {}): EditorNode => ({
  id,
  kind: 'step',
  label: `Label ${id}`,
  bypassed: false,
  displayed: false,
  ...more,
});
const wire = (from: string, to: string): EditorWire => ({
  id: `${from}-${to}`,
  from: { node: from, port: 'out' },
  to: { node: to, port: 'in' },
});
const STAGES: EditorNode[] = [
  step('first', {
    kind: 'stage',
    colour: 'red',
    icon: 'i-lucide-folder',
    nodes: [step('a'), step('b')],
    wires: [wire('a', 'b')],
  }),
  step('second', {
    kind: 'stage',
    colour: 'blue',
    nodes: [step('general', { kind: 'part', nodes: [step('c')] })],
  }),
  step('third', { kind: 'stage', colour: 'green', nodes: [step('d')] }),
];
const OPEN = ['first', 'second', 'general', 'third'];

/** Tells a size observer that these elements have a size. */
const deliver = (resized: ResizeObserverCallback, targets: Element[]) =>
  Reflect.apply(resized, undefined, [targets.map((target) => ({ target }))]);

useStagedPages();
const editor = (props: Record<string, unknown> = {}, slots = {}) =>
  stagedEditor({ nodes: STAGES, kinds: KINDS, expanded: OPEN, ...props }, slots);
const menu = (page: Page) => page.find('nav[aria-label="Stages of Process"]');
const menuButton = (page: Page, name: string) =>
  menu(page)
    .findAll('button')
    .find((each) => each.text().endsWith(name))!;
const current = (page: Page) =>
  menu(page)
    .findAll('[aria-current]')
    .map((each) => each.text().replace(/^\d/, ''));
const button = (page: Page, name: string) => page.find(`button[aria-label="${name}"]`);
const frame = (page: Page, id: string) => page.find(`[data-frame="${id}"]`);
const choose = (page: Page, id: string) => page.find(`[data-node="${id}"] [data-choose]`);
const focusOn = (page: Page, id: string) =>
  page.find<HTMLElement>(`[data-node="${id}"] [data-choose]`).element.focus();
/** Where the editor put a node, from the corner of the row. */
function placeOf(page: Page, id: string): { x: number; y: number } {
  const nodes = page.findComponent(VueFlow).props('nodes')!;
  const { position, parentNode } = nodes.find((each) => each.id === id)!;
  const from = parentNode === undefined ? { x: 0, y: 0 } : placeOf(page, parentNode);
  return { x: from.x + position.x, y: from.y + position.y };
}
/** Where a node's corner shows in the pane. */
function shownAt(page: Page, id: string) {
  const { x, y, zoom } = viewport(page);
  const place = placeOf(page, id);
  return { x: place.x * zoom + x, y: place.y * zoom + y };
}
async function wheel(page: Page, init: WheelEventInit) {
  const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init });
  // happy-dom's WheelEvent takes no modifier from its init.
  Object.defineProperty(event, 'ctrlKey', { value: init.ctrlKey ?? false });
  Object.defineProperty(event, 'metaKey', { value: init.metaKey ?? false });
  Object.defineProperty(event, 'clientX', { value: init.clientX ?? 0 });
  Object.defineProperty(event, 'clientY', { value: init.clientY ?? 0 });
  page.find('.vue-flow__pane').element.dispatchEvent(event);
  await drawn();
  return event;
}

describe('MagiciansNodeEditor over stages', () => {
  it('shows every stage as it opens, each with its name and an arrow on to the next', async () => {
    const page = await editor();
    expect(page.findAll('[data-stage-name]').map((name) => name.text())).toEqual([
      'Label first',
      'Label second',
      'Label third',
    ]);
    expect(page.findAll('[data-arrow]').map((arrow) => arrow.attributes('aria-label'))).toEqual([
      'On to Label second',
      'On to Label third',
    ]);
    expect(viewport(page).zoom).toBeLessThan(FAR_ZOOM);
    expect(shownAt(page, 'first').x).toBeGreaterThan(0);
    expect(shownAt(page, 'third').x).toBeLessThan(PANE.width);
    expect(current(page)).toEqual(['Everything']);
  });

  it('keeps the path, the map and the fit button for a network of no stages', async () => {
    const page = await editor();
    expect(page.find('[aria-label="Path to this network"]').exists()).toBe(false);
    expect(page.find('.vue-flow__minimap').exists()).toBe(false);
    expect(button(page, 'Fit the network').exists()).toBe(false);
    expect(page.findComponent(VueFlow).props()).toMatchObject({
      nodesDraggable: false,
      panOnScroll: true,
      zoomOnDoubleClick: false,
    });
  });

  it('counts the marks under the title of a box zoomed out, each as large as fits', async () => {
    const settings: NodeSettings = {
      schema: { type: 'object', properties: { salt: { title: 'Salt', type: 'boolean' } } },
      data: {},
      options: {
        salt: [
          { id: 'salt', label: 'Salt', mark: { label: 'part', reason: 'Half.', colour: 'info' } },
        ],
      },
    };
    const page = await editor({
      nodes: [step('first', { kind: 'stage', nodes: [step('a', { settings }), step('b')] })],
      expanded: ['first'],
      minZoom: FAR_ZOOM / 2,
      maxZoom: FAR_ZOOM / 2,
      marked: 'not full',
    });
    const title = page.find('[data-node="a"] > [data-choose]');
    expect(title.find('[data-count]').text()).toBe('1 not full');
    const [shown] = page
      .findAllComponents(NodeEditorChoose)
      .filter((each) => each.props('countSize'));
    expect(shown!.props('countSize')).toMatch(/^min\(.*, \d+px\)$/);
    expect(page.find('[data-node="b"] > [data-choose] [data-count]').exists()).toBe(false);
  });

  it('names every control, and nests none in another, by axe', async () => {
    const page = await editor();
    menuButton(page, 'Label first').element.click();
    await drawn();
    vi.useRealTimers();
    const { violations } = await axe.run(page.element, {
      runOnly: {
        type: 'rule',
        values: ['button-name', 'nested-interactive', 'aria-allowed-attr', 'list', 'listitem'],
      },
    });
    expect(violations.map(({ id }) => id)).toEqual([]);
  });

  it('goes to the top of a stage from the step menu, again too, and marks it', async () => {
    const page = await editor();
    await menuButton(page, 'Label third').trigger('click');
    await drawn();
    const there = viewport(page);
    expect(there.zoom).toBeGreaterThan(FAR_ZOOM);
    expect(shownAt(page, 'third').y).toBe(REM);
    expect(current(page)).toEqual(['Label third']);
    await wheel(page, { deltaY: 90 });
    expect(viewport(page).y).toBeLessThan(there.y);
    await menuButton(page, 'Label third').trigger('click');
    expect(viewport(page)).toEqual(there);
    await menuButton(page, 'Everything').trigger('click');
    await drawn();
    expect(current(page)).toEqual(['Everything']);
  });

  it('goes to the top of a stage from its name and from an arrow', async () => {
    const page = await editor();
    await frame(page, 'second').find('[data-stage-name]').trigger('click');
    await drawn();
    expect(current(page)).toEqual(['Label second']);
    // A frame inside a stage has a name, and no press of its own.
    expect(frame(page, 'general').find('[data-stage-name]').exists()).toBe(false);
    expect(frame(page, 'general').text()).toBe('Label general');
    await button(page, 'On to Label third').trigger('click', { detail: 1 });
    await drawn();
    expect(current(page)).toEqual(['Label third']);
    expect(document.activeElement).toBe(document.body);
  });

  it('goes to the stage of a name where the app gives the stages another order', async () => {
    const page = await editor({ order: ['third', 'first'] });
    await frame(page, 'first').find('[data-stage-name]').trigger('click');
    await drawn();
    expect(current(page)).toEqual(['Label first']);
  });

  it('takes the focus to the stage that an arrow goes to by keyboard', async () => {
    const page = await editor();
    await button(page, 'On to Label third').trigger('click', { detail: 0 });
    expect(document.activeElement).toBe(frame(page, 'third').find('[data-stage-name]').element);
  });

  it('folds a frame shut and opens it again', async () => {
    const page = await editor();
    const fold = () => button(page, 'Nodes in Label first');
    expect(fold().attributes()).toMatchObject({
      'aria-expanded': 'true',
      title: 'Folds the frame shut',
    });
    await fold().trigger('click');
    await drawn();
    expect(fold().attributes()).toMatchObject({
      'aria-expanded': 'false',
      title: 'Opens the frame, to show what it holds',
    });
    expect(page.find('[data-node="a"]').exists()).toBe(false);
    await fold().trigger('click');
    await drawn();
    expect(page.find('[data-node="a"]').exists()).toBe(true);
  });

  it('shows only the title of each box below half size, and the whole box from there up', async () => {
    const page = await editor();
    const a = () => page.find('[data-node="a"]');
    expect(a().find('[data-node-head]').classes()).toContain('invisible');
    expect(choose(page, 'a').text()).toBe('Label a, Step');
    expect(a().attributes('style')).toContain(`height: ${STAGE_ROOM.far.box * REM}px`);
    await menuButton(page, 'Label first').trigger('click');
    await drawn();
    expect(a().find('[data-node-head]').classes()).not.toContain('invisible');
    expect(a().findAll('[data-choose]')).toHaveLength(1);
    expect(a().attributes('style')).not.toContain('height');
    expect(a().attributes('style')).toContain('red');
  });

  it('keeps the focus on a box as it swaps its form for its title, and back', async () => {
    const page = await editor();
    focusOn(page, 'a');
    await menuButton(page, 'Label first').trigger('click');
    await drawn();
    expect(document.activeElement).toBe(choose(page, 'a').element);
    await menuButton(page, 'Everything').trigger('click');
    await drawn();
    expect(document.activeElement).toBe(choose(page, 'a').element);
    // A control that stays in sight keeps the focus.
    const everything = menuButton(page, 'Everything').element;
    everything.focus();
    await menuButton(page, 'Label first').trigger('click');
    await drawn();
    expect(document.activeElement).toBe(everything);
  });

  it('gives no box the focus where the box that had it draws no button', async () => {
    const page = await editor({}, { node: () => h('a', { href: '#there' }, 'There') });
    focusOn(page, 'a');
    await menuButton(page, 'Label first').trigger('click');
    await drawn();
    expect(document.activeElement).toBe(document.body);
  });

  it('zooms a pinch about the pointer, and across the line where the boxes swap', async () => {
    const page = await editor();
    const corner = shownAt(page, 'c');
    const pinch = { ctrlKey: true, clientX: corner.x, clientY: corner.y };
    const before = viewport(page).zoom;
    const event = await wheel(page, { ...pinch, deltaY: -1 });
    expect(event.defaultPrevented).toBe(true);
    expect(viewport(page).zoom).toBeGreaterThan(before);
    const still = () => {
      const now = shownAt(page, 'c');
      expect(now.x).toBeCloseTo(corner.x);
      expect(now.y).toBeCloseTo(corner.y);
    };
    still();
    await wheel(page, { ...pinch, deltaY: -60 });
    expect(viewport(page).zoom).toBeGreaterThan(FAR_ZOOM);
    still();
    await wheel(page, { ...pinch, deltaY: 60 });
    expect(viewport(page).zoom).toBeLessThan(FAR_ZOOM);
    still();
  });

  it('zooms one notch of a mouse wheel with Ctrl no further than one press of a button', async () => {
    const page = await editor();
    const before = viewport(page).zoom;
    await wheel(page, { ctrlKey: true, deltaY: 100 });
    expect(viewport(page).zoom).toBeCloseTo(before / 1.2);
  });

  it('zooms with Command and a scroll on a Mac, and pans with it elsewhere', async () => {
    const platform = vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
    const page = await editor();
    const before = viewport(page).zoom;
    await wheel(page, { metaKey: true, deltaY: -10 });
    expect(viewport(page).zoom).toBeGreaterThan(before);
    platform.mockReturnValue('Linux x86_64');
    const now = viewport(page);
    await wheel(page, { metaKey: true, deltaY: -10 });
    expect(viewport(page).zoom).toBe(now.zoom);
  });

  it('zooms with its buttons about the middle of the view, inside the range', async () => {
    const page = await editor({ maxZoom: 0.4 });
    const { zoom } = viewport(page);
    await button(page, 'Zoom out').trigger('click');
    expect(viewport(page).zoom).toBeCloseTo(zoom / 1.2);
    for (let press = 0; press < 6; press += 1) {
      await button(page, 'Zoom in').trigger('click');
    }
    expect(viewport(page).zoom).toBe(0.4);
  });

  it('pans by the least that shows what Tab gave the focus', async () => {
    const page = await editor();
    const before = viewport(page);
    let place = new DOMRect(0, 0, 0, 0);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this === document.activeElement ? place : new DOMRect(0, 0, PANE.width, PANE.height);
    });
    const tabTo = async (x: number, y: number, width = 100) => {
      place = new DOMRect(x, y, width, 50);
      focusOn(page, 'a');
      const from = viewport(page);
      await choose(page, 'a').trigger('keyup', { key: 'Tab' });
      const to = viewport(page);
      return [to.x - from.x, to.y - from.y].map(Math.round);
    };
    expect(await tabTo(100, 100)).toEqual([0, 0]);
    expect(await tabTo(PANE.width + 20, 100)).toEqual([-120 - REM, 0]);
    expect(await tabTo(-40, -30)).toEqual([40 + REM, 30 + REM]);
    // What is wider than the pane shows from its start.
    expect(await tabTo(200, 100, 900)).toEqual([REM - 200, 0]);
    expect(viewport(page).zoom).toBe(before.zoom);
  });

  it('pans over the contents of a box, unless what is under the pointer scrolls that way', async () => {
    const page = await editor(
      {},
      {
        contents: () => [
          h('p', { id: 'plain' }, 'Plain'),
          h('div', { id: 'long', style: 'overflow-x: auto; overflow-y: auto' }, 'Long'),
        ],
      },
    );
    await menuButton(page, 'Label first').trigger('click');
    await drawn();
    const contents = page.find('[data-node="a"] [data-node-contents]');
    const over = async (id: string, delta: { deltaX?: number; deltaY?: number }) => {
      const { x, y } = viewport(page);
      const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...delta });
      contents.find(`#${id}`).element.dispatchEvent(event);
      await drawn();
      const now = viewport(page);
      return [now.x - x, now.y - y];
    };
    expect(await over('plain', { deltaY: 30 })).not.toEqual([0, 0]);
    const long = contents.find('#long').element;
    vi.spyOn(long, 'clientHeight', 'get').mockReturnValue(100);
    vi.spyOn(long, 'scrollHeight', 'get').mockReturnValue(300);
    vi.spyOn(long, 'clientWidth', 'get').mockReturnValue(100);
    vi.spyOn(long, 'scrollWidth', 'get').mockReturnValue(100);
    expect(await over('long', { deltaY: 30 })).toEqual([0, 0]);
    // It is at its top, and has nothing beside it.
    expect(await over('long', { deltaY: -30 })).not.toEqual([0, 0]);
    expect(await over('long', { deltaX: 30 })).not.toEqual([0, 0]);
    long.scrollTop = 200;
    expect(await over('long', { deltaY: 30 })).not.toEqual([0, 0]);
    expect(await over('long', { deltaY: -30 })).toEqual([0, 0]);
  });

  it('leaves the network still as Tab goes to the buttons over it', async () => {
    const page = await editor({
      stages: false,
      nodes: [step('one', { position: { x: 0, y: 0 } })],
    });
    const before = viewport(page);
    const zoom = page.find<HTMLElement>('.vue-flow__panel button[aria-label="Zoom in"]');
    vi.spyOn(zoom.element, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(PANE.width - 47, 15, 32, 32),
    );
    vi.spyOn(
      page.find('.vue-flow').element.parentElement!,
      'getBoundingClientRect',
    ).mockReturnValue(new DOMRect(0, 0, PANE.width, PANE.height));
    zoom.element.focus();
    await zoom.trigger('keyup', { key: 'Tab' });
    expect(viewport(page)).toEqual(before);
  });

  it('stands the ports of a frame inside a stage on its sides', async () => {
    const page = await editor();
    expect(button(page, 'Input of Label general').exists()).toBe(true);
    expect(button(page, 'Output of Label general').exists()).toBe(true);
    const below = button(page, 'Output of Label a').element.closest('.vue-flow__handle')!;
    expect(below.classList.contains('vue-flow__handle-bottom')).toBe(true);
  });

  it('lays the stages out once as all their boxes measure themselves', async () => {
    const pending: { resized: ResizeObserverCallback; heads: Element[] }[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        private readonly kept: { resized: ResizeObserverCallback; heads: Element[] };
        constructor(resized: ResizeObserverCallback) {
          this.kept = { resized, heads: [] };
          pending.push(this.kept);
        }
        observe(target: Element) {
          if (target.hasAttribute('data-node-head')) {
            this.kept.heads.push(target);
          } else {
            deliver(this.kept.resized, [target]);
          }
        }
        unobserve() {}
        disconnect() {}
      },
    );
    const boxes = Array.from({ length: 12 }, (_, at) => step(`box-${at}`));
    const page = await editor({
      nodes: [step('first', { kind: 'stage', nodes: boxes })],
      expanded: ['first'],
    });
    const layouts = new Set([page.findComponent(VueFlow).props('nodes')]);
    // The browser runs each observer on its own, and Vue draws between two of them.
    for (const { resized, heads } of pending.filter((each) => each.heads.length > 0)) {
      deliver(resized, heads);
      await nextTick();
      layouts.add(page.findComponent(VueFlow).props('nodes'));
    }
    expect(layouts.size).toBe(2);
  });

  it('leaves the pointer to the pane between the boxes of a stage', async () => {
    const page = await editor();
    const takes = 'pointer-events-auto';
    expect(frame(page, 'first').classes()).not.toContain(takes);
    expect(frame(page, 'first').find('.stage-heading').classes()).toContain(takes);
    const arrow = page.find('[data-arrow]');
    expect(arrow.classes()).toContain(takes);
    expect(arrow.element.parentElement!.classList.contains(takes)).toBe(false);
    expect(button(page, 'Input of Label general').classes()).toContain(takes);
  });

  it('draws a box as wide as the layout has it, where the app draws its body', async () => {
    const page = await editor({}, { node: () => h('p', 'Body') });
    expect(page.find('[data-node="a"]').attributes('style')).toContain(`width: ${BOX.width}px`);
  });

  it('keeps the margin round a title in rem, so it fits at a larger text size', async () => {
    const rem = 2 * REM;
    document.documentElement.style.fontSize = `${rem}px`;
    const page = await editor();
    document.documentElement.style.fontSize = '';
    const margin = 1.25 * rem;
    const fits = titleSize('Label a', {
      width: STAGE_ROOM.box * rem - margin,
      height: STAGE_ROOM.far.box * rem - margin,
    });
    // happy-dom leaves out a font size that a function gives, so the test reads the one passed on.
    const title = page.find('[data-node="a"]').findComponent(NodeEditorChoose);
    expect(title.props('titleSize')).toContain(`${fits}px`);
  });

  it('lists the stages, each with the boxes it holds, in the list form', async () => {
    const page = await editor({ listBelow: 40 });
    const list = page.find('ol[aria-label="Nodes of the network"]');
    expect(list.find('ol[aria-label="Nodes in Label first"]').text()).toContain('Label b');
  });

  it('shows every stage, and marks none, where there is no stage', async () => {
    const page = await editor({ nodes: [] });
    expect(page.findAll('[data-frame]')).toHaveLength(0);
    expect(current(page)).toEqual(['Everything']);
  });
});

describe('the size of a title', () => {
  it('is the largest at which no word breaks and no line is lost', () => {
    // One word, held by the width: 10 letters of half the size each.
    expect(titleSize('abcdefghij', { width: 100, height: 100 })).toBe(20);
    // One word, held by the height.
    expect(titleSize('ab', { width: 500, height: 23 })).toBe(23 / TITLE_LINE);
    // Two words, which take two lines where they fit larger than on one.
    expect(titleSize('abcde abcde', { width: 100, height: 100 })).toBe(40);
    expect(titleSize('abcde abcde', { width: 100, height: 30 })).toBe(18);
    expect(titleSize('a b c d e f', { width: 10, height: 2 })).toBe(1);
  });

  it('fits a heading on one line', () => {
    expect(headingSize('abcde', 100, 0)).toBe(40);
    expect(headingSize('abcde', 100, 2.5)).toBe(20);
  });
});
