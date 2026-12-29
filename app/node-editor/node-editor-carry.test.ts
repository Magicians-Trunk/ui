import { VueFlow } from '@vue-flow/core';
import { describe, expect, it, vi } from 'vitest';
import {
  BOX,
  PANE,
  REM,
  drawn,
  grip,
  keys,
  line,
  pointer,
  resizePane,
  showPane,
  stagedEditor,
  useStagedPages,
  viewport,
} from '../../test/staged-editor.ts';
import type { Page } from '../../test/staged-editor.ts';
import type { EditorNode, MovePlace, NodeKind, NodeRow } from './types.ts';

const PORTS = { inputs: [], outputs: [], flags: false };
const KINDS: NodeKind[] = [
  { id: 'step', label: 'Step', form: 'step', ...PORTS },
  { id: 'list', label: 'List', form: 'list', ...PORTS },
  { id: 'stage', label: 'Stage', form: 'group', ...PORTS },
];
const step = (id: string, more: Partial<EditorNode> = {}): EditorNode => ({
  id,
  kind: 'step',
  label: `Label ${id}`,
  bypassed: false,
  displayed: false,
  ...more,
});
const settings = {
  schema: {
    type: 'object',
    properties: {
      on: { title: 'On', type: 'boolean' },
      note: { title: 'Note', type: 'string' },
    },
  },
  data: {},
};
const ROWS: NodeRow[] = Array.from({ length: 20 }, (_, at) => ({
  id: `r${at}`,
  label: `Row ${at}`,
  bypassed: false,
  settings: at === 1 ? settings : undefined,
}));
const STEPS = ['a', 'b', 'c'];
const adds = [{ id: 'next', label: 'Add a step', says: 'Adds a step here' }];
/** The network with these rows in its list, or with no list. */
const nodesOf = (rows: NodeRow[] | undefined = ROWS): EditorNode[] => [
  step('s', {
    kind: 'stage',
    adds,
    outOfOrder: { why: 'Another order', label: 'Own order', says: 'Puts them back' },
    nodes: [
      ...STEPS.map((id) => step(id, { moves: true, removable: true, settings })),
      ...(rows === undefined ? [] : [step('l', { kind: 'list', column: 1, rows })]),
    ],
  }),
  step('other', {
    kind: 'stage',
    nodes: [step('inner', { kind: 'stage', nodes: [step('deep')] })],
  }),
  // Taller than the pane, so the view has somewhere to go.
  step('tall', { kind: 'stage', nodes: Array.from({ length: 30 }, (_, at) => step(`t${at}`)) }),
];
const placesOf = (id: string): MovePlace[] =>
  STEPS.map((_, at) => ({
    id: `place ${at}`,
    says: `step ${at + 1} of 3`,
    now: STEPS[at] === id,
    frames: [
      {
        frame: 's',
        nodes: [
          ...STEPS.filter((each) => each !== id)
            .toSpliced(at, 0, id)
            .map((each) => ({ id: each })),
          { id: 'l', column: 1 },
        ],
        wires: [],
      },
    ],
  }));

useStagedPages();
async function editor(props: Record<string, unknown> = {}) {
  const page = await stagedEditor({
    nodes: nodesOf(),
    kinds: KINDS,
    expanded: ['s', 'other', 'inner', 'tall'],
    placesOf,
    'onUpdate:selected': (selected?: string) => page.setProps({ selected }),
    'onUpdate:item': (item?: string) => page.setProps({ item }),
    ...props,
  });
  await page.find('[data-frame="s"] [data-stage-name]').trigger('click');
  await drawn();
  return page;
}
async function run(ms: number) {
  vi.advanceTimersByTime(ms);
  await drawn();
}
const row = (page: Page, id: string) =>
  page.find<HTMLElement>(`[data-network] li[data-item="${id}"]`);
const shift = (page: Page, id: string) => row(page, id).element.style.transform;
const isMoving = (page: Page) => page.find('.network-moving').exists();
/** Drags a grip to the foot of the pane, where the view moves along. */
async function dragToFoot(page: Page, label: string) {
  const press = pointer(page, label, { x: PANE.width / 2, y: PANE.height / 2 });
  await press.down();
  await press.move(0, 10);
  await press.move(0, PANE.height / 2 - 1);
  await run(100);
  return press;
}
/** The box of a step on the page. */
const boxOf = (page: Page, id: string) =>
  page.find<HTMLElement>(`[data-network] [data-node="${id}"]`).element;
/** The middle of a step's box, as a point of the page. */
function pointOf(page: Page, id: string) {
  const node = page
    .findComponent(VueFlow)
    .props('nodes')!
    .find((each) => each.id === id)!;
  const { x, y, zoom } = viewport(page);
  const parent = page
    .findComponent(VueFlow)
    .props('nodes')!
    .find((each) => each.id === node.parentNode)!;
  return {
    x: x + (parent.position.x + node.position.x + BOX.width / 2) * zoom,
    y: y + (parent.position.y + node.position.y + BOX.height / 2) * zoom,
  };
}
/** Presses an element with the pointer, and lets go at the same point or at another. */
async function pressAt(element: HTMLElement, from: { x: number; y: number }, to = from) {
  const init = { bubbles: true, cancelable: true, detail: 1 };
  const at = ({ x, y }: typeof from) => ({ ...init, clientX: x, clientY: y });
  element.dispatchEvent(new PointerEvent('pointerdown', at(from)));
  const down = new MouseEvent('mousedown', at(from));
  element.dispatchEvent(down);
  element.dispatchEvent(new MouseEvent('click', at(to)));
  await drawn();
  return down;
}
/** Whether the view still moves by itself. */
async function pans(page: Page) {
  const before = viewport(page);
  await run(500);
  return JSON.stringify(viewport(page)) !== JSON.stringify(before);
}
const escape = (target: EventTarget) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

describe('a pane that gets smaller', () => {
  it('leaves the view where it is under a box that the person carries', async () => {
    const page = await editor();
    await page.setProps({ selected: 'a' });
    page.vm.showBox('a');
    await drawn();
    const press = pointer(page, 'Label a', { x: PANE.width / 2, y: PANE.height / 2 });
    await press.down();
    await press.move(0, 10);
    const before = viewport(page);
    await resizePane({ ...PANE, height: BOX.height + REM });
    expect(viewport(page)).toEqual(before);
    await press.move(0, 0);
    await press.up();
    await resizePane({ ...PANE, height: BOX.height + REM - 1 });
    expect(viewport(page)).not.toEqual(before);
  });
});

describe('a move that something else ends', () => {
  it('stops the view as the app takes out the list of a carried row', async () => {
    showPane();
    const page = await editor();
    await dragToFoot(page, 'Row 0');
    expect(await pans(page)).toBe(true);
    await page.setProps({
      nodes: nodesOf([]).map((each) => ({
        ...each,
        nodes: each.nodes!.filter(({ id }) => id !== 'l'),
      })),
    });
    await drawn();
    expect(await pans(page)).toBe(false);
    expect(line(page)).toBe('Took Row 0 back to where it was.');
    await keys(page, 'Label a', ' ');
    expect(line(page)).toContain('Lifted Label a.');
  });

  it('ends as the frame of a carried box or row folds', async () => {
    showPane();
    const page = await editor();
    for (const [label, says] of [
      ['Label a', 'Took Label a back to where it was.'],
      ['Row 0', 'Took Row 0 back to where it was.'],
    ] as const) {
      await dragToFoot(page, label);
      await page.setProps({ expanded: [] });
      await drawn();
      expect(line(page)).toBe(says);
      expect(isMoving(page)).toBe(false);
      expect(await pans(page)).toBe(false);
      await page.setProps({ expanded: ['s'] });
      await drawn();
    }
    await keys(page, 'Label a', ' ', 'ArrowDown');
    await page.setProps({ expanded: [] });
    await drawn();
    expect(isMoving(page)).toBe(false);
  });

  it('leaves no frame under way as the editor goes', async () => {
    showPane();
    const page = await editor();
    await dragToFoot(page, 'Row 0');
    page.unmount();
    const asked = vi.spyOn(globalThis, 'requestAnimationFrame');
    vi.advanceTimersByTime(200);
    expect(asked).not.toHaveBeenCalled();
  });

  it('counts nothing more of a drag that the network ended', async () => {
    const page = await editor();
    for (const [label, end] of [
      ['Label a', 'pointerup'],
      ['Row 0', 'pointerup'],
      ['Label a', 'Escape'],
      ['Row 0', 'Escape'],
    ] as const) {
      const press = pointer(page, label);
      await press.down();
      await press.move(0, 90);
      await page.setProps({ readOnly: 'The compile runs.' });
      await drawn();
      await press.move(0, 120);
      if (end === 'Escape') {
        escape(window);
      } else {
        await press.up();
      }
      expect(line(page)).toBe(`Took ${label} back to where it was. The compile runs.`);
      expect(isMoving(page)).toBe(false);
      await page.setProps({ readOnly: undefined });
      await drawn();
    }
    expect(page.emitted('place')).toBeUndefined();
    expect(page.emitted('reorder')).toBeUndefined();
  });

  it('goes back with the reason as the network turns read-only', async () => {
    const page = await editor();
    for (const label of ['Label a', 'Row 0']) {
      await keys(page, label, ' ', 'ArrowDown');
      await page.setProps({ readOnly: 'The compile runs.' });
      await drawn();
      expect(line(page)).toBe(`Took ${label} back to where it was. The compile runs.`);
      await keys(page, label, ' ');
      await page.setProps({ readOnly: undefined });
      await drawn();
    }
    expect(page.emitted('place')).toBeUndefined();
    expect(page.emitted('reorder')).toBeUndefined();
  });
});

describe('new data in the middle of a move', () => {
  it('leaves the view with a carried box as a list takes new rows', async () => {
    showPane();
    const page = await editor();
    await dragToFoot(page, 'Label a');
    await page.setProps({ nodes: nodesOf([...ROWS]) });
    await drawn();
    expect(isMoving(page)).toBe(true);
    expect(await pans(page)).toBe(true);
  });

  it('goes on with a carried row by its id', async () => {
    const page = await editor();
    await keys(page, 'Row 2', ' ', 'ArrowDown');
    await page.setProps({ nodes: nodesOf(ROWS.slice(1)) });
    await drawn();
    expect(grip(page, 'Row 2').attributes('aria-pressed')).toBe('true');
    await keys(page, 'Row 2', 'ArrowDown', ' ');
    expect(page.emitted('reorder')![0]![1]).toEqual([
      'r1',
      'r3',
      'r4',
      'r5',
      'r2',
      ...ROWS.slice(6).map(({ id }) => id),
    ]);
  });

  it('keeps the hold of the pointer on a row that starts from another place', async () => {
    const page = await editor();
    const press = pointer(page, 'Row 2');
    await press.down();
    await press.move(0, 10);
    await page.setProps({ nodes: nodesOf(ROWS.slice(1)) });
    await drawn();
    await press.move(0, 10);
    // One row less over it, so it is one row further from its own place.
    const [, by] = /translateY\((\S+)px\)/.exec(shift(page, 'r2'))!;
    expect(Number(by)).toBeCloseTo(BOX.height + 10 / viewport(page).zoom);
    await press.up();
  });

  it('says so where the carried row is gone', async () => {
    const page = await editor();
    await keys(page, 'Row 2', ' ', 'ArrowDown');
    await page.setProps({ nodes: nodesOf(ROWS.filter(({ id }) => id !== 'r2')) });
    await drawn();
    expect(line(page)).toBe('Took Row 2 back to where it was.');
    expect(shift(page, 'r3')).toBe('');
  });

  it('draws a refused row where it was, though the app gives the same rows', async () => {
    const page = await editor();
    await keys(page, 'Row 0', ' ', 'ArrowDown', ' ');
    expect(shift(page, 'r1')).toBe(`translateY(${-BOX.height}px)`);
    await page.setProps({ nodes: nodesOf() });
    await drawn();
    expect(shift(page, 'r0')).toBe('');
    expect(shift(page, 'r1')).toBe('');
  });
});

describe('the presses that a grip takes', () => {
  it('shows a row that the keys move where it lands, with the least pan', async () => {
    const page = await editor();
    // The list stands at the corner of the network, as the view draws it.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.tagName === 'OL'
        ? new DOMRect(viewport(page).x, viewport(page).y, BOX.width, 0)
        : new DOMRect(0, 0, PANE.width, PANE.height);
    });
    const { y } = viewport(page);
    await keys(page, 'Row 0', ' ', 'ArrowDown');
    expect(viewport(page).y).toBe(y);
    await keys(page, 'Row 0', ...Array.from({ length: 18 }, () => 'ArrowDown'));
    const { zoom } = viewport(page);
    const top = 19 * BOX.height * zoom + viewport(page).y;
    expect(top).toBeGreaterThan(0);
    expect(top + BOX.height * zoom).toBeLessThan(PANE.height);
  });

  it('counts a key that is held down once', async () => {
    const page = await editor();
    for (const key of [' ', 'Enter']) {
      const press = async (repeat: boolean) => {
        grip(page, 'Label a').element.dispatchEvent(new KeyboardEvent('keydown', { key, repeat }));
        await drawn();
      };
      await press(false);
      await press(true);
      await press(true);
      expect(grip(page, 'Label a').attributes('aria-pressed')).toBe('true');
      await keys(page, 'Label a', 'Escape');
    }
  });

  it('lifts and puts down on a press, of a pointer or of a screen reader', async () => {
    const page = await editor();
    const isLifted = () => grip(page, 'Label a').attributes('aria-pressed');
    const { down, up } = pointer(page, 'Label a');
    const click = async (detail: number) => {
      grip(page, 'Label a').element.dispatchEvent(
        new MouseEvent('click', { detail, bubbles: true }),
      );
      await drawn();
    };
    const press = async () => {
      await down();
      await up();
      await click(1);
    };
    await press();
    expect(isLifted()).toBe('true');
    expect(document.activeElement).toBe(grip(page, 'Label a').element);
    expect(line(page)).toBe(
      'Lifted Label a. The arrow keys move it, Space or a press on a place puts it down, and Escape takes it back.',
    );
    await press();
    expect(isLifted()).toBe('false');
    await click(0);
    expect(isLifted()).toBe('true');
    await click(0);
    expect(isLifted()).toBe('false');
    // The browser makes a click of a key that nothing took.
    for (const [type, key] of [
      ['keydown', ' '],
      ['keydown', 'Enter'],
      ['keyup', ' '],
    ] as const) {
      const event = new KeyboardEvent(type, { key, cancelable: true });
      grip(page, 'Label a').element.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    }
  });

  it('puts a lifted step down on a press on a box, and lights nothing', async () => {
    const page = await editor();
    await keys(page, 'Label a', ' ');
    const at = pointOf(page, 'c');
    const down = await pressAt(boxOf(page, 'c'), at);
    // The grip keeps the focus, for the keys and for Escape.
    expect(down.defaultPrevented).toBe(true);
    expect(page.emitted('place')).toHaveLength(1);
    expect(page.props('selected')).toBeUndefined();
    expect(line(page)).toContain('Moved Label a');
  });

  it('takes a lifted step back on a press on the empty canvas, and leaves it on a pan', async () => {
    const page = await editor();
    const canvas = page.find<HTMLElement>('.vue-flow__pane').element;
    await keys(page, 'Label a', ' ');
    await pressAt(canvas, { x: 5, y: 5 }, { x: 80, y: 5 });
    canvas.dispatchEvent(new MouseEvent('click', { detail: 0, bubbles: true }));
    await drawn();
    expect(grip(page, 'Label a').attributes('aria-pressed')).toBe('true');
    await pressAt(canvas, { x: 5, y: 5 });
    expect(line(page)).toBe('Took Label a back to where it was.');
    expect(page.emitted('place')).toBeUndefined();
    await keys(page, 'Label a', ' ');
    // Outside the editor, the page keeps its own press.
    expect((await pressAt(document.body, { x: 5, y: 5 })).defaultPrevented).toBe(false);
    expect(grip(page, 'Label a').attributes('aria-pressed')).toBe('false');
  });

  it('puts a lifted row down on a press in its own list, and nowhere else', async () => {
    const page = await editor();
    await keys(page, 'Row 0', ' ');
    await pressAt(row(page, ROWS[1]!.id).element, { x: 100, y: 5000 });
    expect(page.emitted('reorder')).toHaveLength(1);
    await page.setProps({ nodes: nodesOf() });
    await keys(page, 'Row 0', ' ');
    await pressAt(boxOf(page, 'c'), pointOf(page, 'c'));
    expect(line(page)).toBe('Took Row 0 back to where it was.');
    expect(page.emitted('reorder')).toHaveLength(1);
  });

  it('carries one thing at a time', async () => {
    const page = await editor();
    const first = pointer(page, 'Label a');
    await first.down();
    await first.move(0, 10);
    for (const label of ['Label c', 'Row 0']) {
      const second = pointer(page, label);
      await second.down();
      await second.move(0, 20);
      await second.move(0, 90);
      expect(line(page)).not.toContain(label);
      await second.up();
      await keys(page, label, ' ', 'ArrowDown');
      expect(grip(page, 'Label a').attributes('aria-pressed')).toBe('true');
    }
    await first.up();
    expect(page.emitted('place')).toBeUndefined();
    await keys(page, 'Row 0', ' ');
    expect(line(page)).toContain('Lifted Row 0.');
  });
});

describe('the words and the light of the stages', () => {
  it('says the same words of the app again after an add, a remove and an order put back', async () => {
    const says = 'Done.';
    const page = await editor({ says });
    for (const name of ['Add a step, in Label s', 'Remove Label b', 'Own order, Label s']) {
      await keys(page, 'Label a', ' ', ' ');
      expect(line(page)).toBe('Label a stays where it was.');
      const press = () => page.find(`[data-network] button[aria-label="${name}"]`).trigger('click');
      await press();
      await page.setProps({ nodes: nodesOf() });
      expect(line(page)).toBe(says);
      const spoken = page.find('[role=status] > *').element;
      await press();
      await page.setProps({ nodes: nodesOf() });
      expect(line(page)).toBe(says);
      expect(page.find('[role=status] > *').element).not.toBe(spoken);
    }
  });

  it('says what the app says as a press lights a path, and no more what a move did', async () => {
    const page = await editor({ says: 'Press anything.' });
    await keys(page, 'Label a', ' ', ' ');
    await page.find('[data-network] [data-node="b"]').trigger('click');
    expect(line(page)).toBe('Press anything.');
  });

  it('puts the light out on Escape in a switch, and not where the person writes', async () => {
    const page = await editor();
    const box = page.find('[data-network] [data-node="a"]');
    const lit = async (target: EventTarget) => {
      await page.setProps({ selected: 'a' });
      escape(target);
      await drawn();
      return page.props('selected') === 'a';
    };
    const written = document.createElement('div');
    written.setAttribute('contenteditable', 'true');
    box.element.append(written);
    expect(await lit(written)).toBe(true);
    expect(await lit(box.find('input:not([type=checkbox])').element)).toBe(true);
    expect(await lit(box.find('input[type=checkbox]').element)).toBe(false);
  });

  it('lights nothing from a summary that the app draws', async () => {
    const page = await editor();
    const summary = document.createElement('summary');
    page.find('[data-network] [data-node="a"]').element.append(summary);
    summary.click();
    await drawn();
    expect(page.props('selected')).toBeUndefined();
  });

  it('leaves the light of an editor that does not show', async () => {
    const page = await editor();
    await page.setProps({ selected: 'a' });
    const shows = vi.spyOn(HTMLElement.prototype, 'checkVisibility').mockReturnValue(false);
    escape(document.body);
    await drawn();
    expect(page.props('selected')).toBe('a');
    shows.mockReturnValue(true);
    escape(document.body);
    await drawn();
    expect(page.props('selected')).toBeUndefined();
  });

  it('lights a row with settings by its name, and folds it by its chevron', async () => {
    const page = await editor();
    const chevron = row(page, 'r1').find('button[aria-label="Settings of Row 1"]');
    await chevron.trigger('click');
    expect(chevron.attributes('aria-expanded')).toBe('true');
    expect(page.props('selected')).toBeUndefined();
    const name = row(page, 'r1')
      .findAll('button')
      .find((each) => each.text() === 'Row 1')!;
    await name.trigger('click');
    expect([page.props('selected'), page.props('item')]).toEqual(['l', 'r1']);
    expect(chevron.attributes('aria-expanded')).toBe('true');
  });

  it('lights a frame that the path names, and one that holds something lit', async () => {
    const page = await editor({ lit: { nodes: ['s'] } });
    const lit = () =>
      page.findAll('[data-frame][data-on]').map((frame) => frame.attributes('data-frame'));
    expect(lit()).toEqual(['s']);
    await page.setProps({ lit: { nodes: ['deep'] } });
    expect(lit()).toEqual(['other', 'inner']);
    await page.setProps({ lit: { nodes: [], items: { l: ['r0'] } } });
    expect(lit()).toEqual(['s']);
  });
});
