import { VueFlow } from '@vue-flow/core';
import { describe, expect, it, vi } from 'vitest';
import {
  BOX,
  REM,
  drawn,
  grip,
  keys,
  line,
  pointer,
  showPane,
  stagedEditor,
  useStagedPages,
  viewport,
} from '../../test/staged-editor.ts';
import type { Page } from '../../test/staged-editor.ts';
import { EDGE_SPEED } from './edge-pan.ts';
import { CARRIED_NODE } from './move-place.ts';
import { FOCUS_FRAMES, placeNow } from './moves.ts';
import { TIED_ON_SCREEN, TIED_STEP } from './move-spots.ts';
import { topsOf } from './row-move.ts';
import { STAGE_ROOM } from './stage-layout.ts';
import type { EditorNode, EditorWire, MovePlace, NodeKind } from './types.ts';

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
const wire = (from: string, to: string): EditorWire => ({
  id: `${from}-${to}`,
  from: { node: from, port: 'out' },
  to: { node: to, port: 'in' },
});

/** The order of the steps of each stage, as the app holds it. */
type Order = Record<'first' | 'second', string[]>;
const ORDER: Order = { first: ['a', 'b', 'c'], second: ['d'] };
const chain = (ids: string[]) => ids.slice(1).map((id, at) => wire(ids[at]!, id));
const nodesOf = ({ first, second }: Order): EditorNode[] => [
  step('first', {
    kind: 'stage',
    colour: 'red',
    nodes: first.map((id) => step(id, { moves: true })),
    wires: chain(first),
  }),
  step('second', {
    kind: 'stage',
    nodes: [
      ...second.map((id) => step(id, { moves: true })),
      step('inner', { kind: 'stage', nodes: [step('e')] }),
    ],
  }),
];
/** Every place of a step: each in the first stage, and then the start of the second. */
function placesIn(order: Order, id: string): MovePlace[] {
  const first = order.first.filter((each) => each !== id);
  const second = order.second.filter((each) => each !== id);
  const at = (place: string, says: string, now: boolean, to: Order): MovePlace => ({
    id: place,
    says,
    now,
    frames: [
      { frame: 'first', nodes: to.first.map((each) => ({ id: each })), wires: chain(to.first) },
      {
        frame: 'second',
        nodes: [...to.second, 'inner'].map((each) => ({ id: each, column: 0, width: 12 })),
        wires: [],
      },
    ],
  });
  return [
    ...[...first, id].map((_, place) =>
      at(
        `first ${place}`,
        `step ${place + 1} of ${first.length + 1} in First`,
        order.first[place] === id,
        { first: first.toSpliced(place, 0, id), second },
      ),
    ),
    at('second 0', 'step 1 in Second', order.second[0] === id, { first, second: [id, ...second] }),
  ];
}

useStagedPages();
/** Mounts the editor over an app that gives the order in `order`. */
async function editor(props: Record<string, unknown> = {}) {
  const page = await stagedEditor({
    nodes: nodesOf(ORDER),
    kinds: KINDS,
    expanded: ['first', 'second', 'inner'],
    placesOf: (id: string) => placesIn(ORDER, id),
    ...props,
  });
  // At one pixel for each of Vue Flow's, from the corner.
  await page.find('[data-frame="first"] [data-stage-name]').trigger('click');
  await drawn();
  return page;
}
const drawnNode = (page: Page, id: string) =>
  page
    .findComponent(VueFlow)
    .props('nodes')!
    .find((each) => each.id === id)!;
/** The steps of a stage from the top down, as the editor draws them. */
const orderIn = (page: Page, stage: string) =>
  page
    .findComponent(VueFlow)
    .props('nodes')!
    .filter(({ parentNode, id }) => parentNode === stage && id !== 'inner')
    .toSorted((one, other) => one.position.y - other.position.y)
    .map(({ id }) => id);
function carriedBy(page: Page, id: string) {
  const { style } = page.find<HTMLElement>(`.vue-flow__node[data-id="${id}"]`).element;
  return [style.getPropertyValue('--carried-x'), style.getPropertyValue('--carried-y')];
}
describe('a grip moves a step', () => {
  it('goes through the places with the keys, says each, and asks for the last', async () => {
    const page = await editor();
    await keys(page, 'Label a', ' ');
    expect(line(page)).toBe(
      'Lifted Label a. The arrow keys move it, Space or a press on a place puts it down, and Escape takes it back.',
    );
    expect(grip(page, 'Label a').attributes('aria-pressed')).toBe('true');
    expect(page.findAll('[data-move-slot]')).toHaveLength(1);
    await keys(page, 'Label a', 'ArrowUp', 'x');
    expect(orderIn(page, 'first')).toEqual(['a', 'b', 'c']);
    await keys(page, 'Label a', 'ArrowDown', 'ArrowRight');
    expect(line(page)).toBe('Label a: step 3 of 3 in First');
    expect(orderIn(page, 'first')).toEqual(['b', 'c', 'a']);
    await keys(page, 'Label a', 'ArrowDown', 'ArrowDown');
    expect(orderIn(page, 'second')).toEqual(['a', 'd']);
    expect(drawnNode(page, 'a').parentNode).toBe('second');
    await keys(page, 'Label a', 'ArrowLeft', 'Enter');
    expect(page.emitted('place')).toEqual([['a', 'first 2']]);
    expect(line(page)).toBe('Moved Label a: step 3 of 3 in First');
    expect(page.find('[data-move-slot]').exists()).toBe(false);
  });

  it('keeps the new place until the app answers, and draws no box in a new order', async () => {
    const page = await editor();
    const inPage = () => page.findAll('.vue-flow__node').map((each) => each.attributes('data-id'));
    const before = inPage();
    await keys(page, 'Label a', ' ', 'ArrowDown', ' ');
    expect(orderIn(page, 'first')).toEqual(['b', 'a', 'c']);
    expect(inPage()).toEqual(before);
    // An app that gives the network again as it was refuses the move.
    await page.setProps({ nodes: nodesOf(ORDER) });
    expect(orderIn(page, 'first')).toEqual(['a', 'b', 'c']);
  });

  it('puts it down where it was with no move, and takes it back on Escape or as the focus goes', async () => {
    const page = await editor();
    await keys(page, 'Label b', ' ', ' ');
    expect(line(page)).toBe('Label b stays where it was.');
    for (const back of [
      () => keys(page, 'Label b', 'Escape'),
      () => grip(page, 'Label b').trigger('blur'),
    ]) {
      await keys(page, 'Label b', ' ', 'ArrowDown');
      await back();
      await drawn();
      expect(line(page)).toBe('Took Label b back to where it was.');
      expect(orderIn(page, 'first')).toEqual(['a', 'b', 'c']);
    }
    expect(page.emitted('place')).toBeUndefined();
  });

  it('shows a box that the keys move where it lands, with the least pan', async () => {
    const page = await editor();
    const before = viewport(page);
    await keys(page, 'Label a', ' ', 'ArrowDown');
    expect(viewport(page)).toEqual(before);
    await keys(page, 'Label a', 'ArrowDown', 'ArrowDown');
    expect(viewport(page).x).toBeLessThan(before.x);
  });

  it('follows the pointer, over the place nearest to it, and lands there', async () => {
    const page = await editor();
    const { down, move, up } = pointer(page, 'Label a');
    await down();
    await move(1, 1);
    expect(grip(page, 'Label a').attributes('aria-pressed')).toBe('false');
    await move(10, 10);
    expect(line(page)).toBe('Lifted Label a. Escape takes it back.');
    expect(carriedBy(page, 'a')).toEqual(['10px', '10px']);
    expect(drawnNode(page, 'a').class).toBe(CARRIED_NODE);
    // One box and one gap down.
    const next = BOX.height + STAGE_ROOM.near.gap * REM;
    await move(0, next);
    expect(orderIn(page, 'first')).toEqual(['b', 'a', 'c']);
    expect(carriedBy(page, 'a')).toEqual(['0px', '0px']);
    // A second press while it moves lifts nothing more.
    await down();
    await up();
    expect(page.emitted('place')).toEqual([['a', 'first 1']]);
    expect(carriedBy(page, 'a')).toEqual(['', '']);
    expect(drawnNode(page, 'a').class).toBeUndefined();
  });

  describe('with places that would land in one spot', () => {
    /** The step a has the third of these places now. All of them draw it first in its stage. */
    const [there] = placesIn(ORDER, 'a');
    const tied: MovePlace[] = [
      { ...there!, id: 'refused', says: 'after e', now: false, refused: 'The step e is gone.' },
      { ...there!, id: 'start', says: 'the start of a chain', now: false },
      { ...there!, id: 'works', says: 'after b, if it works', now: false },
      { ...there!, id: 'fails', says: 'after b, if it fails', now: true },
      ...placesIn(ORDER, 'a').slice(1),
    ];
    const apart = TIED_STEP * REM;

    it('keeps the place that it has where a drag ends near its start', async () => {
      const page = await editor({ placesOf: () => tied });
      const { down, move, up } = pointer(page, 'Label a');
      await down();
      await move(apart / 2 - 1, 6);
      await move(3, 3);
      await up();
      expect(line(page)).toBe('Label a stays where it was.');
      expect(page.emitted('place')).toBeUndefined();
    });

    it('gives each of them a spot that the pointer reaches, with its slot and its words', async () => {
      const page = await editor({ placesOf: () => tied });
      const { x } = drawnNode(page, 'a').position;
      const { down, move, up } = pointer(page, 'Label a');
      await down();
      await move(apart, 4);
      expect(line(page)).toBe('Label a: the start of a chain');
      expect(drawnNode(page, 'a').position.x).toBe(x + apart);
      expect(carriedBy(page, 'a')).toEqual(['0px', '4px']);
      await move(2 * apart, 0);
      expect(line(page)).toBe('Label a: after b, if it works');
      expect(drawnNode(page, 'a').position.x).toBe(x + 2 * apart);
      await up();
      expect(page.emitted('place')).toEqual([['a', 'works']]);
    });

    it('keeps them as far apart for the pointer where the whole network shows', async () => {
      const page = await editor({ placesOf: () => tied });
      while (page.vm.zoomEnd === undefined) {
        page.vm.zoomOut();
        await drawn();
      }
      const least = TIED_ON_SCREEN * REM;
      const { down, move, up } = pointer(page, 'Label a');
      await down();
      await move(least, 4);
      expect(line(page)).toBe('Label a: the start of a chain');
      await move(least / 2 - 1, 4);
      await up();
      expect(line(page)).toBe('Label a stays where it was.');
      expect(page.emitted('place')).toBeUndefined();
    });

    it('leaves a refused place to the keys, which say why', async () => {
      const page = await editor({ placesOf: () => tied });
      await keys(page, 'Label a', ' ', 'ArrowUp');
      expect(line(page)).toBe('Label a: after b, if it works');
      await keys(page, 'Label a', 'ArrowUp', 'ArrowUp');
      expect(line(page)).toBe('Label a: after e. The step e is gone.');
      await keys(page, 'Label a', ' ');
      expect(page.emitted('place')).toEqual([['a', 'refused']]);
    });
  });

  it('takes it back on Escape during a drag', async () => {
    const page = await editor();
    const { down, move } = pointer(page, 'Label a');
    await down();
    await move(0, 110);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await drawn();
    expect(orderIn(page, 'first')).toEqual(['a', 'b', 'c']);
    expect(page.emitted('place')).toBeUndefined();
  });

  it('moves the view along near its edge, and stops away from it', async () => {
    showPane();
    const page = await editor();
    const { down, move, up } = pointer(page, 'Label a', { x: 250, y: 250 });
    const { x } = viewport(page);
    await down();
    await move(0, 10);
    await move(250, 0);
    vi.advanceTimersByTime(16);
    vi.advanceTimersByTime(160);
    await drawn();
    const gone = x - viewport(page).x;
    expect(gone).toBeGreaterThan(0);
    expect(gone).toBeLessThanOrEqual(EDGE_SPEED * REM);
    await move(0, 0);
    vi.advanceTimersByTime(32);
    const there = viewport(page);
    vi.advanceTimersByTime(160);
    await drawn();
    expect(viewport(page)).toEqual(there);
    await move(-250, 0);
    await up();
    vi.advanceTimersByTime(160);
    expect(viewport(page).y).toBe(there.y);
  });

  it('goes on through a new network from the app, and goes back where the place is gone', async () => {
    const page = await editor();
    await keys(page, 'Label a', ' ', 'ArrowDown');
    await page.setProps({ nodes: nodesOf(ORDER) });
    expect(orderIn(page, 'first')).toEqual(['b', 'a', 'c']);
    const { down, move, up } = pointer(page, 'Label b');
    await keys(page, 'Label a', 'Escape');
    await down();
    await move(0, 10);
    await page.setProps({ nodes: nodesOf({ ...ORDER, first: ['a', 'c'] }) });
    expect(line(page)).toBe('Took Label b back to where it was.');
    await move(0, 20);
    await up();
    expect(page.emitted('place')).toBeUndefined();
  });

  it('counts nothing more of a drag whose place the app took away', async () => {
    const page = await editor();
    for (const end of [
      (press: ReturnType<typeof pointer>) => press.up(),
      () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })),
    ]) {
      const press = pointer(page, 'Label b');
      await press.down();
      await press.move(0, -110);
      expect(orderIn(page, 'first')).toEqual(['b', 'a', 'c']);
      await page.setProps({
        nodes: nodesOf(ORDER),
        placesOf: (id: string) => placesIn(ORDER, id).slice(1),
      });
      expect(line(page)).toBe('Took Label b back to where it was.');
      await press.move(0, -120);
      await end(press);
      expect(orderIn(page, 'first')).toEqual(['a', 'b', 'c']);
      await page.setProps({ placesOf: (id: string) => placesIn(ORDER, id) });
    }
    expect(page.emitted('place')).toBeUndefined();
  });

  it('has its grip beside the box zoomed out', async () => {
    const page = await editor();
    expect(grip(page, 'Label a').element.style.left).toBe('0.125rem');
    for (let press = 0; press < 4; press += 1) {
      await page.find('button[aria-label="Zoom out"]').trigger('click');
    }
    await drawn();
    expect(grip(page, 'Label a').element.style.right).toBe('100%');
  });

  it('leaves out a place in a folded frame, and takes a box out of one', async () => {
    const page = await editor({ expanded: ['first', 'second'] });
    await keys(page, 'Label a', ' ', 'ArrowDown');
    expect(orderIn(page, 'first')).toEqual(['b', 'a', 'c']);
    await keys(page, 'Label a', 'Escape');
    await page.setProps({
      expanded: ['first'],
      placesOf: (id: string) =>
        placesIn(ORDER, id).map((place) => ({
          ...place,
          frames: place.frames.map((each) =>
            each.frame === 'first' && place.now !== true
              ? { ...each, nodes: [...each.nodes, { id: 'e' }, { id: 'gone' }] }
              : each,
          ),
        })),
    });
    await drawn();
    await keys(page, 'Label a', ' ', 'ArrowDown', 'ArrowDown', 'ArrowDown');
    expect(orderIn(page, 'first')).toEqual(['b', 'c', 'a', 'e']);
  });

  it('gives the grip the focus back once the boxes take their new order', async () => {
    const page = await editor();
    grip(page, 'Label a').element.focus();
    await keys(page, 'Label a', ' ', 'ArrowDown', ' ');
    const { element } = grip(page, 'Label a');
    await page.setProps({ nodes: nodesOf({ ...ORDER, first: ['b', 'a', 'c'] }) });
    element.blur();
    vi.advanceTimersByTime(16);
    expect(document.activeElement).toBe(element);
  });

  it('tries the focus on a box that Vue Flow hides, until it shows or a few frames have gone', async () => {
    const page = await editor();
    const { element } = grip(page, 'Label a');
    element.focus();
    await page.setProps({ nodes: nodesOf({ first: ['b', 'c'], second: ['d', 'a'] }) });
    element.blur();
    // A browser refuses the focus of a hidden element, and says nothing.
    const focus = vi.spyOn(element, 'focus').mockImplementation(() => undefined);
    vi.advanceTimersByTime(FOCUS_FRAMES * 2 * 16);
    expect(focus).toHaveBeenCalledTimes(FOCUS_FRAMES);
    expect(document.activeElement).toBe(document.body);
    focus.mockRestore();
    element.focus();
    await page.setProps({ nodes: nodesOf(ORDER) });
    element.blur();
    const later = vi.spyOn(element, 'focus').mockImplementationOnce(() => undefined);
    vi.advanceTimersByTime(2 * 16);
    expect(document.activeElement).toBe(element);
    later.mockRestore();
  });

  it('names a step by its spoken name, where its title is not its own', async () => {
    const page = await editor();
    const named = nodesOf(ORDER);
    named[0]!.nodes![0]!.spoken = 'lint';
    await page.setProps({ nodes: named });
    await drawn();
    await keys(page, 'lint', ' ');
    expect(line(page)).toContain('Lifted lint.');
  });

  it('fails on places of which none is where the step is', () => {
    expect(() => placeNow('a', [])).toThrow(
      'No place that the app gave for the node a is where it is now.',
    );
  });
});

/** How far each row of the list draws from its place. */
const shiftsOf = (page: Page) =>
  page
    .findAll<HTMLElement>('[data-network] li[data-item]')
    .map((row) => row.element.style.transform);

describe('a grip moves a row', () => {
  const rows = ['one', 'two', 'three'].map((id) => ({ id, label: `Row ${id}`, bypassed: false }));
  const list = () => [
    step('first', { kind: 'stage', nodes: [step('l', { kind: 'list', rows: [...rows] })] }),
  ];

  it('places the rows by their heights', () => {
    expect(topsOf([10, 20, 30], 0, 2)).toEqual([50, 0, 20]);
    expect(topsOf([10, 20, 30], 2, 0)).toEqual([30, 40, 0]);
  });

  it('follows the pointer while the others make room, and lands in the slot', async () => {
    const page = await editor({ nodes: list(), expanded: ['first'] });
    const { down, move, up } = pointer(page, 'Row one');
    await down();
    await move(0, BOX.height + 5);
    expect(shiftsOf(page)).toEqual([
      `translateY(${BOX.height + 5}px)`,
      `translateY(${-BOX.height}px)`,
      'translateY(0px)',
    ]);
    expect(page.find<HTMLElement>('[data-move-slot]').element.style.top).toBe(`${BOX.height}px`);
    expect(line(page)).toBe('Row one: row 2 of 3 in Label l');
    await up();
    expect(page.emitted('reorder')).toEqual([['l', ['two', 'one', 'three']]]);
    expect(line(page)).toBe('Moved Row one: row 2 of 3 in Label l');
    // It keeps its new place until the app gives the rows.
    expect(shiftsOf(page)[0]).toBe(`translateY(${BOX.height}px)`);
    await page.setProps({ nodes: list() });
    expect(shiftsOf(page)).toEqual(['', '', '']);
    await move(0, 0);
    await up();
    expect(page.emitted('reorder')).toHaveLength(1);
  });

  it('moves the view along near its edge, and the row with it', async () => {
    showPane();
    // The stage beside it is taller than the pane, so the view has somewhere to go.
    const tall = Array.from({ length: 30 }, (_, at) => step(`t${at}`));
    const page = await editor({
      nodes: [...list(), step('second', { kind: 'stage', nodes: tall })],
      expanded: ['first', 'second'],
    });
    const { down, move, up } = pointer(page, 'Row one', { x: 250, y: 250 });
    const { y } = viewport(page);
    await down();
    await move(0, 10);
    await move(0, 250);
    vi.advanceTimersByTime(16);
    vi.advanceTimersByTime(160);
    await drawn();
    expect(viewport(page).y).toBeLessThan(y);
    expect(line(page)).toBe('Row one: row 3 of 3 in Label l');
    await up();
    expect(page.emitted('reorder')).toEqual([['l', ['two', 'three', 'one']]]);
  });

  it('stays inside the list with the keys, and goes back on Escape', async () => {
    const page = await editor({ nodes: list(), expanded: ['first'] });
    await keys(page, 'Row three', ' ', 'ArrowDown');
    expect(line(page)).toContain('Lifted Row three.');
    await keys(page, 'Row three', 'ArrowUp', 'Escape');
    expect(line(page)).toBe('Took Row three back to where it was.');
    await keys(page, 'Row three', ' ', ' ');
    expect(line(page)).toBe('Row three stays where it was.');
    expect(page.emitted('reorder')).toBeUndefined();
  });
});

describe('the buttons of a frame and a box', () => {
  const adds = [{ id: 'next', label: 'Add a step', says: 'Adds a step here' }];
  const outOfOrder = { why: 'Runs in another order', label: 'Own order', says: 'Puts them back' };
  const nodes = [
    step('first', { kind: 'stage', adds, outOfOrder, nodes: [step('a', { adds }), step('b')] }),
    step('second', { kind: 'stage', adds, nodes: [] }),
  ];

  it('add a step after a box, and in a frame', async () => {
    const page = await editor({ nodes, expanded: ['first', 'second'] });
    const add = (where: string) => page.find(`button[aria-label="Add a step, ${where}"]`);
    await add('after Label a').trigger('click');
    await add('in Label first').trigger('click');
    await add('in Label second').trigger('click');
    expect(page.emitted('add')).toEqual([
      ['a', 'next'],
      ['first', 'next'],
      ['second', 'next'],
    ]);
    // The box after one with a button leaves the button its room.
    const gap = drawnNode(page, 'b').position.y - drawnNode(page, 'a').position.y - BOX.height;
    expect(gap).toBe((STAGE_ROOM.near.gap + STAGE_ROOM.adds) * REM);
    await page.setProps({ expanded: ['second'] });
    await drawn();
    expect(add('in Label first').exists()).toBe(false);
  });

  it('mark a frame out of its own order, and put it back', async () => {
    const page = await editor({ nodes, expanded: ['first', 'second'] });
    const mark = page.findAll('[data-out-of-order]');
    expect(mark.map((each) => each.attributes('title'))).toEqual(['Runs in another order']);
    await page.find('button[aria-label="Own order, Label first"]').trigger('click');
    expect(page.emitted('putInOrder')).toEqual([['first']]);
    for (let press = 0; press < 4; press += 1) {
      await page.find('button[aria-label="Zoom out"]').trigger('click');
    }
    await drawn();
    expect(page.find('button[aria-label="Own order, Label first"]').exists()).toBe(false);
    expect(page.find('[data-adds]').exists()).toBe(false);
    expect(page.find('[data-out-of-order]').exists()).toBe(true);
  });

  it('say why one of them does nothing, and leave the others', async () => {
    const off = { id: 'off', label: 'Add a file', says: 'Adds a file', unavailable: 'No files.' };
    const page = await editor({
      nodes: [step('first', { kind: 'stage', adds: [...adds, off], nodes: [] })],
      expanded: ['first'],
    });
    const button = page.find('button[aria-label="Add a file, in Label first"]');
    expect(button.attributes()).toMatchObject({ 'aria-disabled': 'true', title: 'No files.' });
    // They stand one under another in a frame, which can be narrower than both.
    expect(page.find('[data-adds]').classes()).toContain('flex-col');
    await button.trigger('click');
    await page.find('button[aria-label="Add a step, in Label first"]').trigger('click');
    expect(page.emitted('add')).toEqual([['first', 'next']]);
  });

  it('say why they do nothing where the network can not change', async () => {
    const readOnly = 'Only to look at.';
    const page = await editor({ nodes, expanded: ['first'], readOnly });
    for (const name of ['Own order, Label first', 'Add a step, after Label a']) {
      const each = page.find(`button[aria-label="${name}"]`);
      expect(each.attributes()).toMatchObject({ 'aria-disabled': 'true', title: readOnly });
      await each.trigger('click');
    }
    expect(page.emitted('add')).toBeUndefined();
    expect(page.emitted('putInOrder')).toBeUndefined();
  });
});
