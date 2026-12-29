import { VueFlow } from '@vue-flow/core';
import axe from 'axe-core';
import { describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import { REM, drawn, stagedEditor, useStagedPages, viewport } from '../../test/staged-editor.ts';
import type { Page } from '../../test/staged-editor.ts';
import MagiciansNodeItem from './MagiciansNodeItem.vue';
import { FAR_ZOOM, STAGE_ROOM } from './stage-layout.ts';
import type { EditorNode, EditorWire, NodeKind } from './types.ts';

const PORTS = {
  inputs: [{ id: 'in', label: 'Input' }],
  outputs: [{ id: 'out', label: 'Output' }],
  flags: false,
};
const KINDS: NodeKind[] = [
  { id: 'step', label: 'Step', form: 'step', ...PORTS },
  { id: 'list', label: 'List', form: 'list', ...PORTS },
  { id: 'stage', label: 'Stage', form: 'group', inputs: [], outputs: [], flags: false },
];
const step = (id: string, more: Partial<EditorNode> = {}): EditorNode => ({
  id,
  kind: 'step',
  label: `Label ${id}`,
  bypassed: false,
  displayed: false,
  ...more,
});
const wire = (from: string, to: string, more: Partial<EditorWire> = {}): EditorWire => ({
  id: `${from}-${to}`,
  from: { node: from, port: 'out' },
  to: { node: to, port: 'in' },
  ...more,
});
const field = {
  schema: { type: 'object', properties: { note: { title: 'Note', type: 'string' } } },
  data: {},
};
const NODES = [
  step('first', {
    kind: 'stage',
    colour: 'red',
    nodes: [
      step('a', { settings: field }),
      step('b'),
      step('l', {
        kind: 'list',
        rows: ['one', 'two'].map((id) => ({ id, label: `Row ${id}`, bypassed: false })),
      }),
    ],
    wires: [wire('a', 'b')],
  }),
  step('second', {
    kind: 'stage',
    colour: 'blue',
    nodes: [
      step('part', { kind: 'stage', nodes: [step('c')] }),
      step('d', { column: 1, unavailable: 'Not here.' }),
    ],
  }),
];
const WIRES = [
  wire('a', 'c', { label: 'Crosses' }),
  wire('c', 'd'),
  wire('first', 'second'),
  wire('a', 'gone'),
];
const FILES = ({ node }: { node: EditorNode }) =>
  node.id === 'b'
    ? ['x', 'y'].map((item) => h(MagiciansNodeItem, { item, title: `File ${item}` }, () => item))
    : undefined;

useStagedPages();
async function editor(props: Record<string, unknown> = {}, mixin: object = {}) {
  const page = await stagedEditor(
    {
      nodes: NODES,
      wires: WIRES,
      kinds: KINDS,
      expanded: ['first', 'second', 'part'],
      says: 'Press anything.',
      'onUpdate:selected': (selected?: string) => page.setProps({ selected }),
      'onUpdate:item': (item?: string) => page.setProps({ item }),
      ...props,
    },
    { contents: FILES },
    [mixin],
  );
  return page;
}
const box = (page: Page, id: string) => page.find(`[data-network] [data-node="${id}"]`);
const title = (page: Page, id: string) => box(page, id).find('[data-choose]');
const pressed = (page: Page) => [page.props('selected'), page.props('item')];
async function goTo(page: Page, name: string) {
  const steps = page.find('nav').findAll('button');
  await steps.find((each) => each.text().endsWith(name))!.trigger('click');
  await drawn();
}
const line = (page: Page) => page.find('[role=status]').text();
const escape = (target: EventTarget) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

describe('the lit path', () => {
  it('zooms to a box by its title, at a size to read with its top in view', async () => {
    const page = await editor();
    expect(viewport(page).zoom).toBeLessThan(1);
    expect(title(page, 'a').attributes('title')).toBe('Zooms to the box, and lights its path');
    await title(page, 'a').trigger('click');
    await drawn();
    expect(pressed(page)).toEqual(['a', undefined]);
    const { y, zoom } = viewport(page);
    expect(zoom).toBe(1);
    // The box stands under the heading of its frame.
    expect(y).toBe(REM - STAGE_ROOM.near.head * REM);
    expect(title(page, 'a').attributes('aria-pressed')).toBe('true');
  });

  it('puts the light out on a second press of the title, and leaves the view', async () => {
    const page = await editor();
    await title(page, 'a').trigger('click');
    await drawn();
    const there = viewport(page);
    await title(page, 'a').trigger('click');
    expect(pressed(page)).toEqual([undefined, undefined]);
    expect(viewport(page)).toEqual(there);
  });

  it('lights a box from anywhere else in it, and never moves the view', async () => {
    const page = await editor();
    const before = viewport(page);
    await box(page, 'a').trigger('click');
    expect(pressed(page)).toEqual(['a', undefined]);
    await box(page, 'a').trigger('click');
    expect(pressed(page)).toEqual([undefined, undefined]);
    expect(viewport(page)).toEqual(before);
    // A press of its title then zooms to the box that is lit already.
    await box(page, 'a').trigger('click');
    await title(page, 'a').trigger('click');
    expect(pressed(page)).toEqual(['a', undefined]);
    expect(viewport(page)).not.toEqual(before);
  });

  it('lights nothing from a control, a box that can not be used, or the pane', async () => {
    const page = await editor();
    await box(page, 'a').find('input').trigger('click');
    await box(page, 'd').trigger('click');
    await title(page, 'd').trigger('click');
    await page.find('.vue-flow__pane').trigger('click');
    page
      .find('.vue-flow__pane')
      .element.parentElement!.parentNode!.dispatchEvent(new Event('click'));
    expect(pressed(page)).toEqual([undefined, undefined]);
  });

  it('lights only what the press began on', async () => {
    const page = await editor();
    const item = (id: string) => box(page, 'b').find(`[data-item="${id}"]`);
    const { element } = box(page, 'b');
    // The browser sends the click of a press from one row to another to the box that holds both.
    await item('x').trigger('pointerdown');
    await box(page, 'b').trigger('click', { detail: 1 });
    expect(pressed(page)).toEqual([undefined, undefined]);
    await box(page, 'a').find('input').trigger('pointerdown');
    await box(page, 'a').trigger('click', { detail: 1 });
    expect(pressed(page)).toEqual([undefined, undefined]);
    const pressBox = async () => {
      await box(page, 'a').trigger('pointerdown');
      await box(page, 'a').trigger('click', { detail: 1 });
    };
    await pressBox();
    expect(pressed(page)).toEqual(['a', undefined]);
    await pressBox();
    expect(pressed(page)).toEqual([undefined, undefined]);
    await item('x').trigger('pointerdown');
    await item('x').trigger('click', { detail: 1 });
    expect(pressed(page)).toEqual(['b', 'x']);
    // A screen reader's press has no pointer, so an older one says nothing of it.
    await item('x').trigger('pointerdown');
    element.dispatchEvent(new MouseEvent('click', { detail: 0, bubbles: true }));
    await drawn();
    expect(pressed(page)).toEqual(['b', undefined]);
  });

  it('lights a row, an item that the app draws, and a frame in a stage', async () => {
    const page = await editor();
    const row = page.find('[data-network] li[data-item="one"]');
    const name = row.find('button[aria-pressed][title*="Lights"]');
    await name.trigger('click');
    expect(pressed(page)).toEqual(['l', 'one']);
    expect(name.attributes('aria-pressed')).toBe('true');
    expect(title(page, 'l').attributes('aria-pressed')).toBe('false');
    await row.trigger('click');
    expect(pressed(page)).toEqual([undefined, undefined]);
    const item = box(page, 'b').find('[data-item="x"]');
    await item.trigger('click');
    expect(pressed(page)).toEqual(['b', 'x']);
    expect(item.attributes('aria-pressed')).toBe('true');
    const frame = page.find('[data-frame="part"]').find('button[aria-pressed]');
    expect(frame.classes()).not.toContain('bg-primary');
    await frame.trigger('click');
    expect(pressed(page)).toEqual(['part', undefined]);
    expect(frame.attributes('aria-pressed')).toBe('true');
    expect(frame.classes()).toEqual(expect.arrayContaining(['bg-primary', 'text-inverted']));
  });

  it('keeps the light on Escape in a select with a choice that is off', async () => {
    const settings = {
      schema: { type: 'object', properties: { flour: { title: 'Flour', enum: ['rye', 'oat'] } } },
      data: {},
      unavailableChoices: { flour: [{ choice: 'oat', reason: 'No oats are left.' }] },
    };
    const page = await editor({
      nodes: [step('first', { kind: 'stage', nodes: [step('a', { settings })] })],
      wires: [],
    });
    await box(page, 'a').trigger('click');
    escape(box(page, 'a').find('[role=combobox]').element);
    await drawn();
    expect(pressed(page)).toEqual(['a', undefined]);
  });

  it('puts the light out on the empty canvas, and on Escape but in a field', async () => {
    const page = await editor();
    const light = () => box(page, 'a').trigger('click');
    await light();
    await page.find('.vue-flow__pane').trigger('click');
    expect(pressed(page)).toEqual([undefined, undefined]);
    await light();
    escape(box(page, 'a').find('input').element);
    expect(pressed(page)).toEqual(['a', undefined]);
    escape(box(page, 'a').element);
    await drawn();
    expect(pressed(page)).toEqual([undefined, undefined]);
    await light();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    expect(pressed(page)).toEqual(['a', undefined]);
    escape(document.body);
    await drawn();
    expect(pressed(page)).toEqual([undefined, undefined]);
  });

  it('marks what the app says joins, and draws only what that changes', async () => {
    const drawnAgain: unknown[] = [];
    const page = await editor(
      {},
      {
        updated(this: { $props: object }) {
          // Only a box of the network takes how it stands in its stage.
          if ('staged' in this.$props) {
            drawnAgain.push(this.$props);
          }
        },
      },
    );
    drawnAgain.length = 0;
    const on = () =>
      page
        .findAll('[data-network] :is([data-node], [data-item], [data-wire])[data-on]')
        .map((each) => each.attributes());
    expect(page.attributes('data-lit')).toBeUndefined();
    await page.setProps({ lit: { nodes: ['a'], items: { l: ['two'], b: ['y'] }, wires: ['a-b'] } });
    expect(page.attributes('data-lit')).toBe('true');
    const marked = on();
    expect(
      marked.map((each) => each['data-node'] ?? each['data-item'] ?? 'wire').toSorted(),
    ).toEqual(['a', 'b', 'l', 'two', 'wire', 'y']);
    expect(box(page, 'a').attributes('data-in-part')).toBeUndefined();
    expect(box(page, 'l').attributes('data-in-part')).toBe('true');
    expect(drawnAgain).toHaveLength(3);
    await page.setProps({ lit: undefined });
    expect(on()).toEqual([]);
    expect(page.attributes('data-lit')).toBeUndefined();
  });

  it('draws a wire inside a stage always, and one between two stages only while it is lit', async () => {
    const page = await editor();
    const wires = () =>
      page
        .findAll('[data-wire]')
        .map((each) => each.element.closest('[data-id]')!.getAttribute('data-id'));
    // Vue Flow draws no wire before it knows both of its nodes.
    expect(
      page
        .findComponent(VueFlow)
        .props('edges')!
        .map(({ id }) => id),
    ).toEqual(['a-b', 'a-c', 'c-d']);
    expect(wires()).toEqual(['a-b', 'c-d']);
    await page.setProps({ lit: { nodes: ['a', 'c'], wires: ['a-c'] } });
    expect(wires()).toEqual(['a-b', 'a-c', 'c-d']);
    await goTo(page, 'Label second');
    expect(page.find('[data-wire][data-on]').text()).toBe('Crosses');
  });

  it('shows no words on a wire zoomed out to the titles, whichever way the network runs', async () => {
    const page = await editor({ lit: { nodes: ['a', 'c'], wires: ['a-c'] } });
    for (const direction of ['right', 'down'] as const) {
      await page.setProps({ direction });
      await goTo(page, 'Label second');
      expect(page.find('[data-id="a-c"]').text()).toBe('Crosses');
      await goTo(page, 'Everything');
      expect(viewport(page).zoom).toBeLessThan(FAR_ZOOM);
      expect(page.find('[data-id="a-c"]').text()).toBe('');
    }
  });

  it('draws a lit wire between two stages round the boxes, from top to bottom', async () => {
    const page = await editor({ lit: { nodes: ['a', 'c'], wires: ['a-c'] } });
    const lineOf = (id: string) =>
      page.find(`[data-id="${id}"] .vue-flow__edge-path`).attributes('d');
    const inside = lineOf('a-b');
    expect(lineOf('a-c')).toContain('C');
    await page.setProps({ direction: 'down' });
    await drawn();
    // Straight lines through the points of its way, with no curve.
    expect(lineOf('a-c')).toMatch(/^M[\d. ]+(L[\d. ]+)+$/);
    expect(page.find('[data-id="a-c"] .vue-flow__edge-interaction').exists()).toBe(false);
    expect(lineOf('a-b')).toBe(inside);
    await goTo(page, 'Label second');
    expect(page.find('[data-id="a-c"]').text()).toBe('Crosses');
  });

  it('says what the app says at its foot, which a screen reader hears', async () => {
    const page = await editor();
    expect(line(page)).toBe('Press anything.');
    await page.setProps({ says: '3 files on this path' });
    expect(line(page)).toBe('3 files on this path');
  });

  it('lets go of an item as the frame that holds it folds', async () => {
    const page = await editor();
    await box(page, 'b').find('[data-item="x"]').trigger('click');
    await page.find('button[aria-label="Nodes in Label first"]').trigger('click');
    await drawn();
    expect(pressed(page)).toEqual([undefined, undefined]);
  });

  it('lights from the list form too, which has no view to move', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
    const page = await editor({ listBelow: 40 });
    const before = viewport(page);
    const listed = page.find('li[data-node="a"] [data-choose]');
    expect(listed.attributes('title')).toBe('Lights the path of the node');
    await listed.trigger('click');
    expect(pressed(page)).toEqual(['a', undefined]);
    expect(viewport(page)).toEqual(before);
    await page.setProps({ lit: { nodes: ['a'] } });
    expect(page.find('li[data-node="a"]').attributes('data-on')).toBe('true');
  });

  it('names every control, and nests none in another, by axe', async () => {
    const page = await editor({ lit: { nodes: ['a'], items: { l: ['one'] } } });
    vi.useRealTimers();
    const { violations } = await axe.run(page.element, {
      runOnly: {
        type: 'rule',
        values: ['button-name', 'nested-interactive', 'aria-allowed-attr', 'list', 'listitem'],
      },
    });
    expect(violations.map(({ id }) => id)).toEqual([]);
  });
});
