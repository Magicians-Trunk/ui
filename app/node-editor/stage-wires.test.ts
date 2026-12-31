// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Rect, XYPosition } from '@vue-flow/core';
import type { LaidOutNetwork } from './expand.ts';
import { heldStill, nodesById } from './move-place.ts';
import { STAGE_ROOM, layStages, rectsOf } from './stage-layout.ts';
import type { DrawnWire, FarLook } from './stage-layout.ts';
import { CROSSING } from './stage-wires.ts';
import type { EditorNode, EditorWire, NetworkDirection, NodeKind } from './types.ts';

const REM = 10;
const BOX = { width: STAGE_ROOM.box * REM, height: 60 };
const KINDS: NodeKind[] = [
  { id: 'step', label: 'Step', form: 'step', inputs: [], outputs: [], flags: false },
  { id: 'frame', label: 'Frame', form: 'group', inputs: [], outputs: [], flags: false },
];
const step = (id: string, column = 0): EditorNode => ({
  id,
  kind: 'step',
  label: id,
  column,
  bypassed: false,
  displayed: false,
});
const frame = (id: string, nodes: EditorNode[], column = 0): EditorNode => ({
  ...step(id, column),
  kind: 'frame',
  nodes,
});
const wire = (from: string, to: string): EditorWire => ({
  id: `${from}-${to}`,
  from: { node: from, port: 'out' },
  to: { node: to, port: 'in' },
});
/** A stage with a box at each place that a wire can start or end at. */
const stage = (id: string) =>
  frame(id, [
    step(`${id}-first`),
    step(`${id}-under`),
    step(`${id}-later`, 1),
    step(`${id}-later-under`, 1),
    frame(`${id}-frame`, [step(`${id}-in`), step(`${id}-in-later`, 1)], 1),
    step(`${id}-last`, 1),
  ]);
const IDS = ['one', 'two', 'three'];
const NODES = IDS.map(stage);
const BOXES = NODES.flatMap(({ nodes }) => nodes!)
  .flatMap((each) => each.nodes ?? [each])
  .map(({ id }) => id);
const OPEN = [...IDS, ...IDS.map((id) => `${id}-frame`)];

/** The stages laid out with one wire. */
const laidWith = (
  from: string,
  to: string,
  open: string[],
  direction: NetworkDirection,
  far?: FarLook,
) =>
  layStages(
    { nodes: NODES, wires: [wire(from, to)] },
    {
      kinds: KINDS,
      order: [],
      open,
      heads: Object.fromEntries(BOXES.map((id) => [id, BOX])),
      rem: REM,
      direction,
      far,
    },
  );

/** The points of a wire, and where everything of its layout sits. */
function routed(
  from: string,
  to: string,
  {
    open = OPEN,
    far,
    direction = 'down',
  }: { open?: string[]; far?: FarLook; direction?: NetworkDirection } = {},
) {
  const laid = laidWith(from, to, open, direction, far);
  const { stages, boxes } = rectsOf(laid.nodes);
  return { way: wayOf(laid), stages, boxes };
}
/** The points with none twice in a row. */
const turnsOf = (way: XYPosition[]) =>
  way.filter(({ x, y }, at) => at === 0 || way[at - 1]!.x !== x || way[at - 1]!.y !== y);
/** The boxes that a way passes behind, less the edges that it starts and ends at. */
const behind = (way: XYPosition[], boxes: Map<string, Rect>) =>
  [...boxes].flatMap(([id, { x, y, width, height }]) =>
    way
      .slice(1)
      .some(
        (to, at) =>
          Math.max(to.x, way[at]!.x) > x &&
          Math.min(to.x, way[at]!.x) < x + width &&
          Math.max(to.y, way[at]!.y) > y &&
          Math.min(to.y, way[at]!.y) < y + height,
      )
      ? [id]
      : [],
  );
const middle = ({ y, height }: Rect) => y + height / 2;
const MARGIN = STAGE_ROOM.margin * REM;
const LANE = STAGE_ROOM.near.stages * REM * CROSSING;
const BESIDE = (STAGE_ROOM.near.columns * REM) / 2;

describe('a wire from one stage to another, from top to bottom', () => {
  it('runs down the margin of the frame between two first columns', () => {
    const { way, stages, boxes } = routed('one-first', 'two-under');
    const [from, to] = ['one-first', 'two-under'].map((id) => boxes.get(id)!);
    const under = stages[0]!.height + LANE;
    expect(turnsOf(way!)).toEqual([
      { x: from!.x, y: middle(from!) },
      { x: MARGIN, y: middle(from!) },
      { x: MARGIN, y: under },
      { x: MARGIN, y: middle(to!) },
      { x: to!.x, y: middle(to!) },
    ]);
  });

  it('runs down the gap beside a later column, and crosses between the stages', () => {
    const { way, stages, boxes } = routed('one-later', 'two-first');
    const [from, to] = ['one-later', 'two-first'].map((id) => boxes.get(id)!);
    const under = stages[0]!.height + LANE;
    expect(turnsOf(way!)).toEqual([
      { x: from!.x, y: middle(from!) },
      { x: from!.x - BESIDE, y: middle(from!) },
      { x: from!.x - BESIDE, y: under },
      { x: MARGIN, y: under },
      { x: MARGIN, y: middle(to!) },
      { x: to!.x, y: middle(to!) },
    ]);
    const later = routed('one-later', 'two-last');
    expect(new Set(later.way!.slice(1, -1).map(({ x }) => x))).toEqual(new Set([from!.x - BESIDE]));
  });

  it('runs in the left margin past a stage in between, open or folded', () => {
    for (const open of [OPEN, OPEN.filter((id) => id !== 'two')]) {
      const { way, stages, boxes } = routed('one-later', 'three-later', { open });
      const [from, to] = ['one-later', 'three-later'].map((id) => boxes.get(id)!);
      const [under, over] = [stages[0]!.height + LANE, stages[2]!.y - LANE];
      expect(turnsOf(way!)).toEqual([
        { x: from!.x, y: middle(from!) },
        { x: from!.x - BESIDE, y: middle(from!) },
        { x: from!.x - BESIDE, y: under },
        { x: MARGIN, y: under },
        { x: MARGIN, y: over },
        { x: to!.x - BESIDE, y: over },
        { x: to!.x - BESIDE, y: middle(to!) },
        { x: to!.x, y: middle(to!) },
      ]);
    }
  });

  it('leaves a frame inside a stage under it, and enters one over it', () => {
    const { way, boxes } = routed('one-in-later', 'two-in-later');
    const [from, to] = ['one-in-later', 'two-in-later'].map((id) => boxes.get(id)!);
    const pad = STAGE_ROOM.near.pad * REM;
    const head = STAGE_ROOM.near.head * REM;
    const points = turnsOf(way!);
    expect(points[2]).toEqual({ x: from!.x - BESIDE, y: from!.y + from!.height + pad + MARGIN });
    expect(points.at(-3)).toEqual({ x: to!.x - BESIDE, y: to!.y - head - MARGIN });
  });

  it('passes behind no box, from any box to any box of a later stage, near and far', () => {
    const looks = [false, true].map((stacked) => ({
      box: { width: 130, height: 65 },
      title: 20,
      stacked,
    }));
    for (const far of [undefined, ...looks]) {
      for (const from of BOXES.filter((id) => id.startsWith('one'))) {
        for (const to of BOXES.filter((id) => !id.startsWith('one'))) {
          const { way, boxes } = routed(from, to, { far });
          expect(behind(way!, boxes)).toEqual([]);
        }
      }
    }
  });

  it('goes from box to box by itself from left to right, and draws none to a folded box', () => {
    expect(routed('one-first', 'two-first', { direction: 'right' }).way).toBeUndefined();
    expect(routed('one-first', 'one-later').way).toBeUndefined();
    const folded = OPEN.filter((id) => id !== 'two');
    expect(routed('one-first', 'two-first', { open: folded }).way).toBeUndefined();
  });
});

/** The points of the one wire of a layout. */
function wayOf({ edges }: Pick<LaidOutNetwork, 'edges'>): XYPosition[] | undefined {
  const data: DrawnWire | undefined = edges[0]?.data;
  return data?.way;
}

describe('a wire of a box that draws aside on its move', () => {
  const ASIDE = 30;
  const ways = (moved: string, from = 'one-later', to = 'two-first') => {
    const laid = laidWith(from, to, OPEN, 'down');
    const place = { id: 'here', says: 'here', now: true, frames: [] };
    const drawn = heldStill(laid, laid, nodesById(NODES), {
      node: moved,
      place,
      aside: ASIDE,
      carried: true,
    });
    return [laid, drawn].map(wayOf);
  };

  it('starts or ends at the box, and leaves its other points', () => {
    const [before, from] = ways('one-later');
    expect(from![0]).toEqual({ x: before![0]!.x + ASIDE, y: before![0]!.y });
    expect(from!.slice(1)).toEqual(before!.slice(1));
    const [, to] = ways('two-first');
    expect(to!.at(-1)).toEqual({ x: before!.at(-1)!.x + ASIDE, y: before!.at(-1)!.y });
    expect(to!.slice(0, -1)).toEqual(before!.slice(0, -1));
  });

  it('stays where it is as another box draws aside', () => {
    const [before, after] = ways('three-first');
    expect(after).toEqual(before);
  });
});

describe('a wire from a box to another column of its frame', () => {
  /** A file goes down the first column, and a changed one across from its second box. */
  const ways = {
    ...frame('ways', [step('folder'), step('held'), step('rules'), step('changed', 1)]),
    wires: [wire('folder', 'held'), wire('held', 'rules'), wire('held', 'changed')],
  };

  it.each<[string, NetworkDirection, FarLook | undefined]>([
    ['near, from left to right', 'right', undefined],
    ['near, from top to bottom', 'down', undefined],
    ['zoomed out', 'right', { box: { width: 130, height: 55 }, title: 24, stacked: false }],
  ])('runs through the gap between the two, behind no box: %s', (_look, direction, far) => {
    const { nodes, edges } = layStages(
      { nodes: [ways], wires: [] },
      {
        kinds: KINDS,
        order: [],
        open: ['ways'],
        heads: Object.fromEntries(ways.nodes!.map(({ id }) => [id, BOX])),
        rem: REM,
        direction,
        far,
      },
    );
    const { boxes } = rectsOf(nodes);
    const [held, changed] = ['held', 'changed'].map((id) => boxes.get(id)!);
    const [down, across] = [wayOf({ edges }), wayOf({ edges: edges.slice(2) })];
    // A wire down a column keeps its curve.
    expect(down).toBeUndefined();
    expect(across!.at(0)).toEqual({ x: held!.x + held!.width, y: middle(held!) });
    expect(across!.at(-1)).toEqual({ x: changed!.x, y: middle(changed!) });
    expect(behind(across!, boxes)).toEqual([]);
  });
});
