// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LetterCanvas } from '../../test/letter-canvas.ts';
import { EVERY_MARGIN, EVERY_ZOOM, farLook } from './far-look.ts';
import { FAR_ZOOM, STAGE_ROOM, layStages, rectsOf } from './stage-layout.ts';
import type { FarLook } from './stage-layout.ts';
import { stageInView, topOf, wholeOf } from './stage-view.ts';
import type { EditorNode, EditorWire, NetworkDirection, NodeKind } from './types.ts';

const REM = 10;
const BOX = { width: STAGE_ROOM.box * REM, height: 60 };
const KINDS: NodeKind[] = [
  { id: 'step', label: 'Step', form: 'step', inputs: [], outputs: [], flags: false },
  { id: 'frame', label: 'Frame', form: 'group', inputs: [], outputs: [], flags: false },
];
const step = (id: string, more: Partial<EditorNode> = {}): EditorNode => ({
  id,
  kind: 'step',
  label: id,
  bypassed: false,
  displayed: false,
  ...more,
});
const stage = (id: string, nodes: EditorNode[], wires: EditorWire[] = []) =>
  step(id, { kind: 'frame', colour: 'red', nodes, wires });
const wire = (from: string, to: string): EditorWire => ({
  id: `${from}-${to}`,
  from: { node: from, port: 'out' },
  to: { node: to, port: 'in' },
});

const NETWORK = {
  nodes: [
    stage('first', [step('a')]),
    stage(
      'second',
      [step('b'), step('c'), step('d', { column: 1 }), step('e', { column: 1 })],
      [wire('b', 'c'), wire('c', 'd')],
    ),
    stage('third', [step('f')]),
  ],
  wires: [wire('a', 'e')],
};
const IDS = ['a', 'b', 'c', 'd', 'e', 'f'];
const given = {
  kinds: KINDS,
  order: [],
  open: ['first', 'second', 'third'],
  heads: Object.fromEntries(IDS.map((id) => [id, BOX])),
  rem: REM,
};
const laid = (direction?: NetworkDirection, far?: FarLook) =>
  layStages(NETWORK, { ...given, direction, far });

/** Where the boxes sit in their frames. */
const placesIn = (direction: NetworkDirection) =>
  laid(direction)
    .nodes.filter(({ parentNode }) => parentNode !== undefined)
    .map(({ id, position }) => [id, position]);
const rect = (y: number, height: number) => ({ x: 0, y, width: 400, height });
/** The look of every stage in a pane of a width, and how wide the stages draw. */
function every(pane: number) {
  const far = farLook(NETWORK, { ...given, direction: 'down' }, pane, false);
  return { far, across: laid('down', far).box.width * EVERY_ZOOM };
}

describe('a network of stages from top to bottom', () => {
  it('stands the frames one under the other, on one left edge and at one width', () => {
    const { nodes, box } = laid('down');
    const { stages } = rectsOf(nodes);
    const gap = STAGE_ROOM.near.stages * REM;
    expect(stages.map(({ x }) => x)).toEqual([0, 0, 0]);
    expect(new Set(stages.map(({ width }) => width)).size).toBe(1);
    expect(stages[1]!.y).toBe(stages[0]!.height + gap);
    expect(stages[2]!.y).toBe(stages[1]!.y + stages[1]!.height + gap);
    // Each frame is as tall as its own boxes, and all are as wide as the widest.
    expect(stages[1]!.height).toBeGreaterThan(stages[0]!.height);
    const widest = Math.max(...rectsOf(laid('right').nodes).stages.map(({ width }) => width));
    expect(box).toEqual({
      x: 0,
      y: 0,
      width: widest,
      height: stages[2]!.y + stages[2]!.height,
    });
  });

  it('stands a fat arrow in each gap, as wide as the frames', () => {
    const { nodes, box } = laid('down');
    const { stages } = rectsOf(nodes);
    const arrows = nodes.filter(({ type }) => type === 'arrow');
    expect(arrows.map(({ position }) => position)).toEqual([
      { x: 0, y: stages[0]!.height },
      { x: 0, y: stages[1]!.y + stages[1]!.height },
    ]);
    expect(arrows[0]!.data!.staged!.size).toEqual({
      width: box.width,
      height: STAGE_ROOM.near.stages * REM,
    });
  });

  it('keeps the columns and the order of the boxes in a stage', () => {
    expect(placesIn('down')).toEqual(placesIn('right'));
  });

  it('runs from left to right where no direction is given', () => {
    expect(laid()).toEqual(laid('right'));
  });
});

describe('the view of stages from top to bottom', () => {
  const PANE = { width: 1000, height: 600 };
  const RANGE = { min: 0.01, max: 2 };

  it('names the stage in the middle of the height of the view', () => {
    const stages = [rect(0, 400), rect(500, 400), rect(1000, 400)];
    const seen = (y: number) => stageInView({ x: 0, y, zoom: 1 }, PANE, stages, 'down');
    expect([seen(200), seen(-300), seen(-900), seen(5000)]).toEqual([0, 1, 2, 0]);
  });

  it('shows a short stage in the middle of the height, and a tall one from its top', () => {
    expect(topOf(PANE, rect(500, 200), RANGE, REM, 'down')).toEqual({ x: 300, y: -300, zoom: 1 });
    expect(topOf(PANE, rect(500, 5000), RANGE, REM, 'down')).toEqual({
      x: 300,
      y: REM - 500,
      zoom: 1,
    });
  });
});

describe('the view of one box', () => {
  const PANE = { width: 1000, height: 600 };
  const RANGE = { min: 0.01, max: 2 };
  const shown = (height: number, direction?: 'down') => {
    const box = rect(500, height);
    const view = wholeOf(PANE, box, RANGE, REM, direction);
    const [top, bottom] = [view.y + box.y * view.zoom, view.y + (box.y + height) * view.zoom];
    return { box, view, top, bottom };
  };

  it.each([undefined, 'down'] as const)('shows all of a box taller than the pane: %s', (way) => {
    const { view, top, bottom } = shown(1000, way);
    expect(view.zoom).toBeCloseTo((PANE.height - 2 * REM) / 1000);
    expect(top).toBeCloseTo(REM);
    expect(bottom).toBeCloseTo(PANE.height - REM);
  });

  it('shows a box that fits as the top of a stage shows, and so one too tall for its settings to show', () => {
    for (const height of [200, 5000]) {
      const { box, view } = shown(height);
      expect(view).toEqual(topOf(PANE, box, RANGE, REM));
    }
  });

  it.each([undefined, 'down'] as const)(
    'shows the title of a box too tall for its settings to show: %s',
    (way) => {
      const { view, top } = shown(5000, way);
      expect(top).toBeCloseTo(REM);
      expect(view.zoom).toBeGreaterThan(FAR_ZOOM);
    },
  );
});

describe('every stage from top to bottom', () => {
  beforeEach(() => {
    vi.stubGlobal('OffscreenCanvas', LetterCanvas);
    vi.stubGlobal('document', { body: undefined });
    vi.stubGlobal('getComputedStyle', () => ({ fontFamily: 'Test' }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('makes the widest stage as wide as the pane', () => {
    const { far, across } = every(900);
    expect(across).toBeCloseTo(900 - 2 * EVERY_MARGIN * REM);
    expect(far.stacked).toBe(false);
  });

  it('stacks the boxes only where the widest stage does not fit the pane', () => {
    // From left to right, the three stages beside one another don't fit this pane.
    expect(farLook(NETWORK, { ...given, direction: 'right' }, 200, false).stacked).toBe(true);
    expect(every(200).far.stacked).toBe(false);
    const { far, across } = every(100);
    expect(far.stacked).toBe(true);
    expect(across).toBeCloseTo(100 - 2 * EVERY_MARGIN * REM);
  });
});
