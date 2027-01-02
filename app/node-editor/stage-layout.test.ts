// @vitest-environment node
import { Position } from '@vue-flow/core';
import type { Rect } from '@vue-flow/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LetterCanvas } from '../../test/letter-canvas.ts';
import { MUTED_NODE, positionOf, stageLine, zoomedAt } from './network.ts';
import { EVERY_MARGIN, EVERY_ZOOM, farLook } from './far-look.ts';
import { FAR_ZOOM, STAGE_ROOM, layStages, rectsOf } from './stage-layout.ts';
import type { FarLook } from './stage-layout.ts';
import { carried, everyStage, stageInView, topOf } from './stage-view.ts';
import type { EditorNode, EditorWire, NodeKind, NodeSettings } from './types.ts';

const REM = 10;
const PAD = STAGE_ROOM.near.pad * REM;
const HEAD = STAGE_ROOM.near.head * REM;
const GAP = STAGE_ROOM.near.gap * REM;
const BOX = STAGE_ROOM.box * REM;

const KINDS: NodeKind[] = [
  { id: 'step', label: 'Step', form: 'step', inputs: [], outputs: [], flags: false },
  { id: 'frame', label: 'Frame', form: 'group', inputs: [], outputs: [], flags: false },
];
const step = (id: string, more: Partial<EditorNode> = {}): EditorNode => ({
  id,
  kind: 'step',
  label: `Label ${id}`,
  bypassed: false,
  displayed: false,
  ...more,
});
const frame = (id: string, nodes: EditorNode[] | undefined, more: Partial<EditorNode> = {}) =>
  step(id, { kind: 'frame', nodes, ...more });
const wire = (from: string, to: string): EditorWire => ({
  id: `${from}-${to}`,
  from: { node: from, port: 'out' },
  to: { node: to, port: 'in' },
});

const STAGES: EditorNode[] = [
  frame(
    'first',
    [step('a', { width: 20 }), step('b', { muted: true }), step('c', { column: 2 }), step('d')],
    { colour: 'red', wires: [wire('a', 'b'), wire('a', 'c')] },
  ),
  frame(
    'second',
    [
      frame('general', [step('e', { width: 30 })]),
      frame('yours', [step('f'), step('g')], { wires: [wire('f', 'g')] }),
    ],
    { colour: 'blue', wires: [wire('general', 'yours')] },
  ),
  frame('third', undefined),
];
const OPEN = ['first', 'second', 'general', 'yours', 'third'];
const HEIGHTS: Record<string, number> = { a: 50, b: 60, c: 70, d: 80, e: 40, f: 30, g: 20 };
const HEADS = Object.fromEntries(
  Object.entries(HEIGHTS).map(([id, height]) => [id, { width: BOX, height }]),
);
const FAR: FarLook = { box: { width: 130, height: 55 }, title: 24, stacked: false };
const laid = ({
  open = OPEN,
  far = undefined as FarLook | undefined,
  order = [] as string[],
  heads = HEADS,
} = {}) =>
  layStages(
    { nodes: STAGES, wires: [wire('first', 'second')] },
    { kinds: KINDS, order, open, heads, rem: REM, far },
  );
type Laid = ReturnType<typeof laid>;
const at = (given: Laid, id: string) => given.nodes.find((each) => each.id === id)!;
const sizeOf = (given: Laid, id: string) => at(given, id).data!.staged!.size;

describe('the layout of a network of stages', () => {
  it('draws no wire past the next box where the boxes of a frame stack in one column', () => {
    const ways = frame(
      'first',
      [step('a'), step('b', { column: 1 }), step('c'), step('d', { column: 1 })],
      { wires: [wire('a', 'b'), wire('a', 'c'), wire('b', 'd')] },
    );
    const drawnWires = (stacked: boolean) =>
      layStages(
        { nodes: [ways], wires: [] },
        {
          kinds: KINDS,
          order: [],
          open: ['first'],
          heads: HEADS,
          rem: REM,
          far: { ...FAR, stacked },
        },
      ).edges.map(({ id }) => id);
    expect(drawnWires(false)).toEqual(['a-b', 'a-c', 'b-d']);
    expect(drawnWires(true)).toEqual(['a-c', 'b-d']);
  });

  it('keeps the columns of a frame whose columns are ways apart, where every other frame stacks', () => {
    const boxes = [step('a'), step('b', { column: 1 }), step('c'), step('d', { column: 1 })];
    const wires = [wire('a', 'b'), wire('a', 'c'), wire('b', 'd')];
    const { edges, nodes } = layStages(
      { nodes: [frame('first', boxes, { wires, waysApart: true })], wires: [] },
      {
        kinds: KINDS,
        order: [],
        open: ['first'],
        heads: HEADS,
        rem: REM,
        far: { ...FAR, stacked: true },
      },
    );
    expect(edges.map(({ id }) => id)).toEqual(['a-b', 'a-c', 'b-d']);
    const placeOf = (id: string) => nodes.find((each) => each.id === id)!.position;
    expect(placeOf('b').x).toBeGreaterThan(placeOf('a').x + FAR.box.width);
    expect(placeOf('b').y).toBe(placeOf('a').y);
    expect(placeOf('d').x).toBe(placeOf('b').x);
  });

  it('leaves room in a frame for each of its buttons that add a node, one under another', () => {
    const heightWith = (count: number) => {
      const adds = Array.from({ length: count }, (_, id) => ({
        id: `${id}`,
        label: `Add ${id}`,
        says: 'Adds a step here',
      }));
      const given = layStages(
        { nodes: [frame('first', [step('a')], { adds })], wires: [] },
        { kinds: KINDS, order: [], open: ['first'], heads: HEADS, rem: REM, far: undefined },
      );
      return sizeOf(given, 'first').height;
    };
    expect(heightWith(2) - heightWith(1)).toBeCloseTo(STAGE_ROOM.adds * REM);
    expect(heightWith(3) - heightWith(2)).toBeCloseTo(STAGE_ROOM.adds * REM);
  });

  it('puts the frames in a row, on one top line and at one height', () => {
    const given = laid();
    const { stages } = rectsOf(given.nodes);
    expect(stages.map(({ y }) => y)).toEqual([0, 0, 0]);
    expect(new Set(stages.map(({ height }) => height)).size).toBe(1);
    expect(stages[1]!.x).toBe(stages[0]!.width + STAGE_ROOM.near.stages * REM);
    expect(given.box).toEqual({
      x: 0,
      y: 0,
      width: stages[2]!.x + stages[2]!.width,
      height: stages[0]!.height,
    });
  });

  it('stands a fat arrow in each gap, in the colour of the stage it leaves', () => {
    const given = laid();
    const arrow = at(given, 'first-to-second');
    expect(arrow.position).toEqual({ x: sizeOf(given, 'first').width, y: 0 });
    expect(arrow.data!.staged).toMatchObject({ colour: 'red', next: { id: 'second' } });
    expect(given.nodes.filter(({ type }) => type === 'arrow')).toHaveLength(2);
  });

  it('fades a stage that is muted, and no other', () => {
    const { nodes } = layStages(
      { nodes: [frame('faded', [], { muted: true }), frame('plain', [])], wires: [] },
      { kinds: KINDS, order: [], open: [], heads: {}, rem: REM },
    );
    const classOf = (id: string) => nodes.find((each) => each.id === id)!.class;
    expect(classOf('faded')).toBe(MUTED_NODE);
    expect(classOf('plain')).toBeUndefined();
  });

  it('flows the boxes of each column from the top, with one gap between them', () => {
    const given = laid();
    expect(['a', 'b', 'd'].map((id) => at(given, id).position)).toEqual([
      { x: PAD, y: HEAD },
      { x: PAD, y: HEAD + 50 + GAP },
      { x: PAD, y: HEAD + 50 + 60 + 2 * GAP },
    ]);
    // The second column stands beside the widest box of the first, and starts at the top too.
    expect(at(given, 'c').position).toEqual({
      x: PAD + 20 * REM + STAGE_ROOM.near.columns * REM,
      y: HEAD,
    });
    expect(sizeOf(given, 'first').width).toBe(
      2 * PAD + 20 * REM + STAGE_ROOM.near.columns * REM + BOX,
    );
    expect(at(given, 'b').class).toBe(MUTED_NODE);
  });

  it('puts frames in a frame, each as wide as their column', () => {
    const given = laid();
    const general = sizeOf(given, 'general');
    expect(general).toEqual({ width: 30 * REM + 2 * PAD, height: HEAD + 40 + PAD });
    expect(sizeOf(given, 'yours').width).toBe(general.width);
    expect(at(given, 'yours').position.y).toBe(HEAD + general.height + GAP);
    expect(at(given, 'f')).toMatchObject({ parentNode: 'yours', position: { x: PAD, y: HEAD } });
    expect(given.holders.get('f')!.holder).toBe('yours');
    expect(given.holders.get('second')!.holder).toBeUndefined();
  });

  it('runs a wire down a column, and across from one column to another', () => {
    const given = laid();
    const sides = (id: string) => at(given, id).data!.staged!.sides;
    expect(sides('a')).toEqual({ input: Position.Left, output: Position.Bottom });
    expect(sides('b')).toEqual({ input: Position.Top, output: Position.Right });
    expect(sides('c')).toEqual({ input: Position.Left, output: Position.Right });
    // Vue Flow measures the ports again as a side changes.
    expect(at(given, 'b')).toMatchObject({ sourcePosition: 'right', targetPosition: 'top' });
    expect(given.edges.map(({ id, zIndex, style }) => [id, zIndex, style])).toEqual([
      ['a-b', 1, { stroke: stageLine('red') }],
      ['a-c', 1, { stroke: stageLine('red') }],
      ['general-yours', 1, { stroke: stageLine('blue') }],
      ['f-g', 2, { stroke: stageLine('blue') }],
    ]);
    expect(given.wires).toHaveLength(4);
    // The arrow at the end of a wire has the colour of its line.
    expect(given.edges[0]!.markerEnd).toMatchObject({ color: stageLine('red') });
  });

  it('folds a frame to its heading, and keeps a folded stage as tall as the others', () => {
    const given = laid({ open: ['first', 'second', 'general'] });
    expect(at(given, 'f')).toBeUndefined();
    expect(given.holders.has('f')).toBe(false);
    expect(given.edges.map(({ id }) => id)).not.toContain('f-g');
    expect(sizeOf(given, 'yours').height).toBe(HEAD);
    const folded = laid({ open: ['second', 'general', 'yours'] });
    expect(sizeOf(folded, 'first')).toEqual({
      width: BOX,
      height: sizeOf(folded, 'second').height,
    });
  });

  it('gives every box and every title one size zoomed out, whatever it measures', () => {
    const given = laid({ far: FAR, heads: {} });
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) {
      expect(sizeOf(given, id)).toEqual(FAR.box);
    }
    expect(new Set(given.nodes.map(({ data }) => data!.staged!.title))).toEqual(new Set([24]));
    expect(sizeOf(given, 'third').width).toBe(FAR.box.width + 2 * STAGE_ROOM.far.pad * REM);
    expect(sizeOf(laid({ heads: {} }), 'a').height).toBe(0);
  });

  it('puts the boxes of a column in the order given', () => {
    const given = laid({ order: ['d', 'a'] });
    expect(at(given, 'd').position.y).toBe(HEAD);
    expect(at(given, 'a').position.y).toBeGreaterThan(at(given, 'd').position.y);
  });

  it('has no size where there is no stage', () => {
    const none = layStages(
      { nodes: [], wires: [] },
      { kinds: KINDS, order: [], open: [], heads: {}, rem: REM },
    );
    expect(none.box).toEqual({ x: 0, y: 0, width: 0, height: 0 });
  });

  it('fails on a node outside a stage that has no position', () => {
    expect(() => positionOf(step('lost'))).toThrow('The node lost has no position');
  });
});

const rect = (x: number, width: number): Rect => ({ x, y: 0, width, height: 500 });
/** The margin over the top of a stage: 1 rem. */
const STAGE_LINE = REM;

describe('the view of a network of stages', () => {
  const PANE = { width: 1000, height: 600 };
  const RANGE = { min: 0.01, max: 2 };

  it('shows every stage from the top left corner, at the zoom that shows only the titles', () => {
    expect(EVERY_ZOOM).toBeLessThan(FAR_ZOOM);
    expect(everyStage(REM)).toEqual({ x: 7.5, y: 7.5, zoom: EVERY_ZOOM });
  });

  it('shows the top of a stage in the middle, or from its left edge where it is too wide', () => {
    const narrow = topOf(PANE, rect(300, 400), RANGE, REM);
    expect(narrow).toEqual({ x: 0, y: STAGE_LINE, zoom: 1 });
    const wide = topOf(PANE, rect(300, 5000), RANGE, REM);
    expect(wide.zoom).toBeGreaterThan(FAR_ZOOM);
    expect(300 * wide.zoom + wide.x).toBeCloseTo(2 * REM);
  });

  it('names the stage in the middle of the view, and none while every stage shows', () => {
    const stages = [rect(0, 400), rect(500, 400), rect(1000, 400)];
    const seen = (x: number, zoom: number) => stageInView({ x, y: 0, zoom }, PANE, stages);
    expect(seen(0, EVERY_ZOOM)).toBe(-1);
    expect(seen(-300, EVERY_ZOOM)).toBe(-1);
    expect(seen(0, 1)).toBe(1);
    expect(seen(400, 1)).toBe(0);
    expect(seen(-700, 1)).toBe(2);
    expect(seen(5000, 1)).toBe(0);
    expect(stageInView({ x: 0, y: 0, zoom: 1 }, PANE, [])).toBe(-1);
  });

  it('keeps the point under the pointer still as it zooms', () => {
    const pointer = { x: 200, y: 100 };
    const next = zoomedAt({ x: 40, y: 20, zoom: 1 }, pointer, 1.5);
    expect((pointer.x - next.x) / next.zoom).toBeCloseTo(160);
    expect((pointer.y - next.y) / next.zoom).toBeCloseTo(80);
  });

  it('carries a point along with the box nearest to it, from one layout to the other', () => {
    const from = {
      stages: [],
      ids: [],
      frames: new Map<string, Rect>(),
      boxes: new Map([
        ['far', { x: 900, y: 0, width: 100, height: 40 }],
        ['near', { x: 100, y: 100, width: 100, height: 40 }],
      ]),
    };
    const to = {
      stages: [],
      ids: [],
      frames: new Map<string, Rect>(),
      boxes: new Map([
        ['far', { x: 0, y: 0, width: 100, height: 40 }],
        ['near', { x: 300, y: 200, width: 100, height: 160 }],
      ]),
    };
    expect(carried({ x: 150, y: 120 }, from, to)).toEqual({ x: 350, y: 280 });
    expect(carried({ x: 90, y: 90 }, from, to)).toEqual({ x: 290, y: 190 });
    expect(carried({ x: 210, y: 150 }, from, to)).toEqual({ x: 410, y: 370 });
    const none = {
      stages: [],
      ids: [],
      boxes: new Map<string, Rect>(),
      frames: new Map<string, Rect>(),
    };
    expect(carried({ x: 5, y: 6 }, none, none)).toEqual({ x: 5, y: 6 });
  });
});

/** A network of one stage, whose first box has this title. */
const long = (label: string) => ({
  nodes: [frame('only', [step('a', { label }), step('b')])],
  wires: [],
});

describe('the size of every box while every stage shows', () => {
  beforeEach(() => vi.stubGlobal('OffscreenCanvas', LetterCanvas));
  beforeEach(() => vi.stubGlobal('document', { body: undefined }));
  beforeEach(() => vi.stubGlobal('getComputedStyle', () => ({ fontFamily: 'Test' })));
  afterEach(() => vi.unstubAllGlobals());

  const network = { nodes: STAGES, wires: [] };
  const given = { kinds: KINDS, order: [], open: OPEN, heads: HEADS, rem: REM };
  const acrossOf = (far: FarLook) => layStages(network, { ...given, far }).box.width * EVERY_ZOOM;
  const least = (0.75 * REM) / EVERY_ZOOM;

  it('makes the stages as wide as the pane', () => {
    for (const pane of [600, 1200, 1890]) {
      const look = farLook(network, given, pane, false);
      expect(acrossOf(look)).toBeCloseTo(pane - 2 * EVERY_MARGIN * REM);
      expect(look.title).toBeGreaterThanOrEqual(least);
    }
  });

  it('keeps every title large enough to read in a narrow pane, which the stages go past', () => {
    const look = farLook(network, given, 100, false);
    expect(look.box.width).toBe(STAGE_ROOM.title.least * REM);
    expect(acrossOf(look)).toBeGreaterThan(100);
    expect(look.title).toBeGreaterThanOrEqual(least);
  });

  it('stacks the boxes of a stage in one column only where two columns do not fit', () => {
    const wide = {
      nodes: ['one', 'two'].map((id) =>
        frame(id, [
          step(`${id}-a`, { column: 0 }),
          step(`${id}-b`, { column: 1 }),
          step(`${id}-c`, { column: 1 }),
        ]),
      ),
      wires: [],
    };
    const all = { ...given, open: ['one', 'two'] };
    const placed = (pane: number) => {
      const far = farLook(wide, all, pane, false);
      const row = layStages(wide, { ...all, far });
      const { boxes } = rectsOf(row.nodes);
      return { far, across: row.box.width * EVERY_ZOOM, at: (id: string) => boxes.get(id)! };
    };
    const beside = placed(900);
    expect(beside.at('one-b').x).toBeGreaterThan(beside.at('one-a').x);
    expect(beside.at('one-b').y).toBe(beside.at('one-a').y);
    const stacked = placed(250);
    expect(stacked.across).toBeCloseTo(250 - 2 * EVERY_MARGIN * REM);
    const [first, second, third] = ['one-a', 'one-b', 'one-c'].map(stacked.at);
    expect([second!.x, third!.x]).toEqual([first!.x, first!.x]);
    expect(second!.y).toBeGreaterThanOrEqual(first!.y + first!.height);
    expect(third!.y).toBeGreaterThanOrEqual(second!.y + second!.height);
    expect(stacked.far.title).toBeGreaterThanOrEqual(least);
    // At a size to read, a stage keeps its columns, and a zoom carries the pointer along with its box.
    const heads = Object.fromEntries(
      ['one', 'two'].flatMap((id) =>
        ['a', 'b', 'c'].map((each) => [`${id}-${each}`, { width: BOX, height: 60 }]),
      ),
    );
    const near = rectsOf(layStages(wide, { ...all, heads }).nodes);
    const far = rectsOf(layStages(wide, { ...all, far: stacked.far }).nodes);
    expect(near.boxes.get('one-b')!.x).toBeGreaterThan(near.boxes.get('one-a')!.x);
    for (const [id, box] of far.boxes) {
      const { x, y } = carried({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, far, near);
      const there = near.boxes.get(id)!;
      expect([x, y]).toEqual([
        expect.closeTo(there.x + there.width / 2),
        expect.closeTo(there.y + there.height / 2),
      ]);
    }
  });

  it('goes by the longest title, and no lower than the least size', () => {
    const open = { ...given, open: ['only'] };
    const size = (label: string, pane: number) => farLook(long(label), open, pane, false).title;
    expect(size('Short', 150)).toBeGreaterThan(size('Transformationsandmore', 150));
    expect(size('x'.repeat(200), 300)).toBe(least);
    expect(size('a', 5000)).toBe((1.125 * REM) / EVERY_ZOOM);
  });

  it('makes room for the counts of the marks, where any box has one', () => {
    const settings: NodeSettings = {
      schema: { type: 'object', properties: { salt: { title: 'Salt', type: 'boolean' } } },
      data: {},
      options: {
        salt: [
          { id: 'salt', label: 'Salt', mark: { label: 'part', reason: 'Half.', colour: 'info' } },
        ],
      },
    };
    const marked = { nodes: [frame('only', [step('a', { settings })])], wires: [] };
    const height = (shown: boolean, of = marked) => farLook(of, given, 600, shown).box.height;
    expect(height(true)).toBe(height(false) + STAGE_ROOM.title.count * REM);
    expect(height(true, network)).toBe(height(false));
  });

  it('has the least size where there is no stage', () => {
    const none = farLook({ nodes: [], wires: [] }, given, 600, false);
    expect(none.box.width).toBe(STAGE_ROOM.title.least * REM);
  });
});
