import { VueFlow } from '@vue-flow/core';
import { describe, expect, it, vi } from 'vitest';
import {
  FRAME,
  IDS,
  STAGES,
  editor,
  lastPlace,
  node,
  press,
  settle,
  through,
} from '../../test/gliding-editor.ts';
import { askLessMotion } from '../../test/motion.ts';
import { moveToWindow } from '../../test/other-window.ts';
import {
  BOX,
  PANE,
  REM,
  drawn,
  keys,
  line,
  pointer,
  resizePane,
  showPane,
  useStagedPages,
  viewport,
} from '../../test/staged-editor.ts';
import type { Page } from '../../test/staged-editor.ts';
import { EVERY_MARGIN, EVERY_ZOOM } from './far-look.ts';
import { GLIDE } from './glide.ts';
import { BROAD, STAGE_ROOM } from './stage-layout.ts';
import type { EditorNode, MovePlace, NetworkDirection, NodeKind } from './types.ts';

useStagedPages();

const down = (props: Record<string, unknown> = {}) => editor({ direction: 'down', ...props });
/** Turns the network, as the app's button does. */
async function turn(page: Page, direction: NetworkDirection) {
  await page.setProps({ direction });
  await drawn();
}
const current = (page: Page) =>
  page.findAll('nav [aria-current]').map((each) => each.text().replace(/^\d/, ''));
/** Where a node's corner shows in the pane. */
function shownAt(page: Page, id: string) {
  const nodes = page.findComponent(VueFlow).props('nodes')!;
  const cornerOf = (of: string): { x: number; y: number } => {
    const { position, parentNode } = nodes.find((each) => each.id === of)!;
    const from = parentNode === undefined ? { x: 0, y: 0 } : cornerOf(parentNode);
    return { x: from.x + position.x, y: from.y + position.y };
  };
  const { x, y, zoom } = viewport(page);
  const corner = cornerOf(id);
  return { x: corner.x * zoom + x, y: corner.y * zoom + y };
}
async function scroll(page: Page, by: { deltaX?: number; deltaY?: number }) {
  page
    .find('.vue-flow__pane')
    .element.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ...by }));
  await drawn();
}
const HOME = { x: EVERY_MARGIN * REM, y: EVERY_MARGIN * REM, zoom: EVERY_ZOOM };
/** Stages of one box each, which leave the middle of the view as the network turns down. */
const SHORT: EditorNode[] = IDS.map((id) => node(id, { kind: 'stage', nodes: [node(`${id}-0`)] }));
/** Stages too tall for the pane, each of one column. */
const TALL: EditorNode[] = IDS.map((id) =>
  node(id, {
    kind: 'stage',
    nodes: Array.from({ length: 12 }, (_, at) => node(`${id}-${at}`)),
  }),
);

/** The places of a box: at the start of the first stage, or of the second. */
const twoPlaces = (id: string): MovePlace[] =>
  ['first', 'second'].map((frame, at) => ({
    id: frame,
    says: `step ${at + 1} of 2`,
    now: at === 0,
    frames: ['first', 'second'].map((each) => ({
      frame: each,
      nodes: [
        ...(each === frame ? [{ id }] : []),
        ...STAGES.find((stage) => stage.id === each)!
          .nodes!.filter((one) => one.id !== id)
          .map((one) => ({ id: one.id })),
      ],
      wires: [],
    })),
  }));

describe('MagiciansNodeEditor over stages from top to bottom', () => {
  it('opens on every stage, or on the top of the one that it names', async () => {
    const every = await down();
    expect(viewport(every)).toEqual(HOME);
    expect(current(every)).toEqual(['Everything']);
    const one = await down({ opensOn: 'third' });
    expect(current(one)).toEqual(['Label third']);
    expect(shownAt(one, 'third').y).toBeGreaterThanOrEqual(REM);
  });

  it('goes to each stage from the step menu, and marks it, however short it is', async () => {
    const page = await down();
    for (const id of IDS) {
      await press(page, `Label ${id}`);
      await drawn();
      expect(current(page)).toEqual([`Label ${id}`]);
      expect(shownAt(page, id).y).toBeGreaterThanOrEqual(REM);
      expect(shownAt(page, id).y).toBeLessThan(PANE.height / 2);
    }
    await press(page, 'Everything');
    await drawn();
    expect(viewport(page)).toEqual(HOME);
  });

  it('points each fat arrow down, at the middle of the width of the view', async () => {
    const page = await down({ opensOn: 'first' });
    const arrow = page.find<HTMLElement>('[data-arrow]');
    expect(arrow.find('svg').attributes('viewBox')).toBe('0 0 150 114');
    const style = () => arrow.element.style;
    const before = parseFloat(style().left);
    expect(parseFloat(style().width)).toBe(STAGE_ROOM.near.stages * REM * BROAD);
    await scroll(page, { deltaX: 40 });
    expect(parseFloat(style().left)).toBeGreaterThan(before);
    await arrow.trigger('click');
    expect(current(page)).toEqual(['Label second']);
  });

  it('says that Zoom Out ends while a stage is under the pane, and that all show in a tall one', async () => {
    const page = await down({ nodes: TALL });
    const { vm } = page;
    expect(vm.zoomEnd).toBe('least');
    await resizePane({ width: 500, height: 5000 });
    expect(vm.zoomEnd).toBe('whole');
  });

  it('moves a box by the keys and by the pointer, and pans at the foot of the pane', async () => {
    const page = await down({
      opensOn: 'first',
      placesOf: twoPlaces,
    });
    await keys(page, 'Label first-1', ' ', 'ArrowDown');
    expect(line(page)).toContain('step 2 of 2');
    const box = shownAt(page, 'first-1');
    expect(box.y).toBeGreaterThan(0);
    expect(box.y).toBeLessThan(PANE.height);
    await keys(page, 'Label first-1', 'Escape');
    showPane();
    const hand = pointer(page, 'Label first-1');
    await hand.down();
    const { y } = viewport(page);
    await hand.move(100, PANE.height - 101);
    vi.advanceTimersByTime(FRAME);
    vi.advanceTimersByTime(FRAME);
    await drawn();
    expect(viewport(page).y).toBeLessThan(y);
    // The box is nearest to its place in the second stage there, and stays in it.
    await hand.up();
    expect(page.emitted('place')).toEqual([['first-1', 'second']]);
    expect(shownAt(page, 'first-1').y).toBeGreaterThan(shownAt(page, 'second').y);
  });
});

describe('the turn of a network of stages', () => {
  it('keeps the stage in the middle of the view, in both directions', async () => {
    const page = await editor();
    for (const id of ['third', 'fourth', 'first']) {
      await press(page, `Label ${id}`);
      await drawn();
      await turn(page, 'down');
      expect(current(page)).toEqual([`Label ${id}`]);
      expect(shownAt(page, id).y).toBeLessThan(PANE.height / 2);
      await turn(page, 'right');
      expect(current(page)).toEqual([`Label ${id}`]);
      expect(shownAt(page, id).x).toBeLessThan(PANE.width / 2);
    }
  });

  it('leaves the boxes where they are, while the stage stays in the middle', async () => {
    const page = await editor({ nodes: TALL });
    await press(page, 'Label second');
    await scroll(page, { deltaY: 300 });
    const before = shownAt(page, 'second-5');
    await turn(page, 'down');
    const after = shownAt(page, 'second-5');
    expect([after.x, after.y]).toEqual([expect.closeTo(before.x), expect.closeTo(before.y)]);
  });

  it('goes on showing every stage, and fits them again as the pane changes size', async () => {
    const page = await editor({ nodes: TALL, stagesPlace: 'every' });
    await scroll(page, { deltaX: PANE.width });
    await turn(page, 'down');
    // The person was at the last stage, which is under the pane from there on.
    expect(viewport(page).y).toBeLessThan(HOME.y);
    expect(shownAt(page, 'fourth').y).toBeLessThan(PANE.height);
    await press(page, 'Everything');
    await turn(page, 'right');
    await turn(page, 'down');
    expect(viewport(page)).toEqual(HOME);
    expect(current(page)).toEqual(['Everything']);
    await resizePane({ width: 900, height: 500 });
    expect(viewport(page)).toEqual(HOME);
  });

  it('brings a stage under the pane back in view, while the titles alone show', async () => {
    const page = await down({ nodes: TALL });
    await scroll(page, { deltaY: 2 * PANE.height });
    expect(viewport(page).y).toBeLessThan(HOME.y);
    await turn(page, 'right');
    expect(viewport(page).y).toBe(HOME.y);
    expect(viewport(page).zoom).toBe(EVERY_ZOOM);
    const last = shownAt(page, 'fourth');
    expect(last.x).toBeLessThan(PANE.width);
  });

  it('fits the first view again as the pane changes size after a turn', async () => {
    const page = await editor({ opensOn: 'second' });
    await turn(page, 'down');
    const before = viewport(page);
    await resizePane({ width: 900, height: 700 });
    expect(viewport(page)).not.toEqual(before);
    expect(current(page)).toEqual(['Label second']);
    expect(page.emitted('update:stagesPlace')).toBeUndefined();
  });

  it('glides to the new place, and goes there at once for a person who asks for less motion', async () => {
    const page = await editor({ nodes: SHORT, opensOn: 'third' });
    askLessMotion(false);
    await press(page, 'Label second');
    await settle(page);
    await turn(page, 'down');
    const seen = await through(page, (of) => shownAt(of, 'second').y);
    expect(new Set(seen).size).toBeGreaterThan(3);
    expect(current(page)).toEqual(['Label second']);
    askLessMotion(true);
    await turn(page, 'right');
    const there = viewport(page);
    expect(await settle(page)).toEqual(expect.arrayContaining([there]));
    expect(viewport(page)).toEqual(there);
  });

  it('opens at the stage that the person left, where the network turned while it was closed', async () => {
    const page = await down();
    await press(page, 'Label third');
    await drawn();
    const place = lastPlace(page)?.[0];
    expect(place).toMatchObject({ down: true });
    const same = await down({ stagesPlace: place });
    expect(viewport(same)).toEqual(viewport(page));
    const turned = await editor({ stagesPlace: place });
    expect(current(turned)).toEqual(['Label third']);
  });

  it('turns a network that has no stage yet, and one of no stages, and moves nothing', async () => {
    const empty = await editor({ nodes: [], expanded: [] });
    await scroll(empty, { deltaY: 40 });
    const before = viewport(empty);
    await turn(empty, 'down');
    expect(viewport(empty)).toEqual(before);
    const plain = await editor({
      stages: false,
      nodes: [node('one', { position: { x: 0, y: 0 } })],
      expanded: [],
    });
    const at = viewport(plain);
    await turn(plain, 'down');
    expect(viewport(plain)).toEqual(at);
  });

  it('glides by the frames of a window of its own', async () => {
    const page = await editor({ nodes: SHORT, opensOn: 'third' });
    const other = await moveToWindow(page);
    await press(page, 'Label second');
    for (let ran = 0; ran <= GLIDE; ran += FRAME) {
      await other.frame();
    }
    await turn(page, 'down');
    const start = shownAt(page, 'second').y;
    await other.frame();
    expect(shownAt(page, 'second').y).not.toBe(start);
    for (let ran = 0; ran < GLIDE; ran += FRAME) {
      await other.frame();
    }
    expect(current(page)).toEqual(['Label second']);
  });
});

const FIELD = {
  schema: { type: 'object', properties: { note: { title: 'Note', type: 'string' } } },
  data: {},
};
/** The stages with so many more boxes in the first one. */
const grown = (nodes: EditorNode[], more: number) =>
  nodes.map((stage, at) =>
    at === 0
      ? {
          ...stage,
          nodes: [
            ...stage.nodes!,
            ...Array.from({ length: more }, (_, each) => node(`more-${each}`)),
          ],
        }
      : stage,
  );
const choose = (page: Page, id: string) =>
  page.find(`[data-network] [data-node="${id}"] [data-choose]`).trigger('click');

describe('a box that the person goes to', () => {
  it('stands in the middle of the height from top to bottom, so its stage is the one marked', async () => {
    const page = await down({ opensOn: 'first' });
    await choose(page, 'second-3');
    await drawn();
    expect(current(page)).toEqual(['Label second']);
    const { y } = shownAt(page, 'second-3');
    expect(y).toBeGreaterThan(PANE.height / 4);
    await turn(page, 'right');
    expect(current(page)).toEqual(['Label second']);
  });

  it.each<NetworkDirection>(['right', 'down'])(
    'stays where it is as a box above it in its stage comes, with the network to the %s',
    async (direction) => {
      const page = await editor({ nodes: TALL, direction });
      await choose(page, 'second-6');
      await drawn();
      const before = shownAt(page, 'second-6');
      const above = Array.from({ length: 3 }, (_, at) => node(`above-${at}`));
      const nodes = TALL.map((stage) =>
        stage.id === 'second' ? { ...stage, nodes: [...above, ...stage.nodes!] } : stage,
      );
      await page.setProps({ nodes });
      await drawn();
      expect(shownAt(page, 'second-6').y).toBeCloseTo(before.y);
      // Once the person scrolls away, the stage keeps its place, and not the box.
      await scroll(page, { deltaY: 40 });
      const there = viewport(page);
      await page.setProps({ nodes: TALL });
      await drawn();
      expect(viewport(page)).toEqual(there);
    },
  );

  it('stays in view as the network turns, at the foot of a tall stage', async () => {
    const page = await editor({ nodes: TALL });
    await choose(page, 'second-11');
    await drawn();
    await turn(page, 'down');
    expect(current(page)).toEqual(['Label second']);
    const { y } = shownAt(page, 'second-11');
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(PANE.height);
  });
});

describe('a stage whose place moves from top to bottom', () => {
  it('stays where it is as one above it grows, and as one above it goes', async () => {
    const page = await down();
    await press(page, 'Label third');
    await scroll(page, { deltaY: 40 });
    const before = shownAt(page, 'third');
    await page.setProps({ nodes: grown(STAGES, 5) });
    await drawn();
    expect(shownAt(page, 'third').y).toBeCloseTo(before.y);
    await page.setProps({ nodes: STAGES.slice(1) });
    await drawn();
    expect(shownAt(page, 'third').y).toBeCloseTo(before.y);
    expect(lastPlace(page)).toEqual([{ ...viewport(page), down: true }]);
    // With no stage of those that the view kept, it stays.
    const there = viewport(page);
    const fresh = [node('new', { kind: 'stage', nodes: [] })];
    for (const nodes of [fresh, [], fresh]) {
      await page.setProps({ nodes });
      await drawn();
      expect(viewport(page)).toEqual(there);
    }
  });

  it('fits the view again where it still fits', async () => {
    const page = await down({ opensOn: 'third' });
    const before = shownAt(page, 'third');
    await page.setProps({ nodes: grown(STAGES, 5) });
    await drawn();
    expect(shownAt(page, 'third')).toEqual(before);
    expect(page.emitted('update:stagesPlace')).toBeUndefined();
  });

  it('goes on with a glide under way', async () => {
    const page = await down({ opensOn: 'first' });
    askLessMotion(false);
    await press(page, 'Label third');
    vi.advanceTimersByTime(FRAME);
    await drawn();
    const before = shownAt(page, 'third').y;
    await page.setProps({ nodes: grown(STAGES, 5) });
    await drawn();
    expect(shownAt(page, 'third').y).toBeLessThanOrEqual(before);
    expect(shownAt(page, 'third').y).toBeGreaterThan(PANE.height / 2);
    await settle(page);
    expect(current(page)).toEqual(['Label third']);
    expect(shownAt(page, 'third').y).toBeLessThan(PANE.height / 2);
  });
});

/** The middle of the pane, away from its edges. */
const MIDDLE = { x: PANE.width / 2, y: PANE.height / 2 };

describe('a turn from another window', () => {
  it('leaves a form that has the focus where it is', async () => {
    const nodes = STAGES.map((stage) => ({
      ...stage,
      nodes: stage.nodes!.map((one) => ({ ...one, settings: FIELD })),
    }));
    const page = await editor({ nodes, opensOn: 'second' });
    page
      .find<HTMLElement>('[data-network] [data-node="second-3"] [data-node-settings] input')
      .element.focus();
    const before = shownAt(page, 'second-3');
    await turn(page, 'down');
    expect(shownAt(page, 'second-3')).toEqual(before);
    await page.setProps({ nodes: grown(nodes, 5) });
    await drawn();
    expect(shownAt(page, 'second-3')).toEqual(before);
  });

  it('goes at once while the person carries a box, which follows the pointer again', async () => {
    showPane();
    const page = await editor({ opensOn: 'first', placesOf: twoPlaces });
    askLessMotion(false);
    const hand = pointer(page, 'Label first-1', MIDDLE);
    await hand.down();
    await hand.move(30, 10);
    const box = page.find<HTMLElement>('.vue-flow__node[data-id="first-1"]').element;
    /** Where the pointer shows the box. */
    const carriedAt = () => {
      const [x, y] = ['x', 'y'].map((side) =>
        parseFloat(box.style.getPropertyValue(`--carried-${side}`)),
      );
      const { zoom } = viewport(page);
      const slot = shownAt(page, 'first-1');
      return [slot.x + x! * zoom, slot.y + y! * zoom];
    };
    const before = carriedAt();
    await turn(page, 'down');
    await drawn();
    const there = viewport(page);
    const after = carriedAt();
    expect(after).toEqual(before.map((each) => expect.closeTo(each)));
    await settle(page);
    expect(viewport(page)).toEqual(there);
    await hand.up();
    expect(line(page)).toContain('Label first-1');
  });

  it('has a carried row of a list follow the pointer again', async () => {
    const LIST: NodeKind = {
      id: 'list',
      label: 'List',
      form: 'list',
      inputs: [],
      outputs: [],
      flags: false,
    };
    const STAGE: NodeKind = { ...LIST, id: 'stage', label: 'Stage', form: 'group' };
    const STEP: NodeKind = { ...LIST, id: 'step', label: 'Step', form: 'step' };
    const rows = ['one', 'two', 'three'].map((id) => ({
      id,
      label: `Row ${id}`,
      bypassed: false,
    }));
    const nodes = STAGES.map((stage) =>
      stage.id === 'second' ? { ...stage, nodes: [node('l', { kind: 'list', rows })] } : stage,
    );
    showPane();
    const page = await editor({ nodes, kinds: [LIST, STAGE, STEP], opensOn: 'second' });
    askLessMotion(false);
    const hand = pointer(page, 'Row one', MIDDLE);
    const shift = () => page.find<HTMLElement>('li[data-item="one"]').element.style.transform;
    await hand.down();
    await hand.move(0, BOX.height + 10);
    await turn(page, 'down');
    await drawn();
    const there = [shift(), line(page), viewport(page)];
    // The row is where the pointer has it already, so a move to the same point changes nothing.
    await hand.move(0, BOX.height + 10);
    expect([shift(), line(page), viewport(page)]).toEqual(there);
    await settle(page);
    expect(viewport(page)).toEqual(there[2]);
    await hand.up();
  });
});

/** Holds a box at a corner of the pane until the view stops, and gives where it stopped. */
async function holdAt(page: Page, x: number, y: number) {
  showPane();
  const hand = pointer(page, 'Label first-1');
  await hand.down();
  await hand.move(10, 10);
  await hand.move(x, y);
  for (let ran = 0; ran < 200; ran += 1) {
    vi.advanceTimersByTime(FRAME * 4);
  }
  await drawn();
  return hand;
}

describe('a long hold at the edge of the pane', () => {
  const margin = EVERY_MARGIN * REM;

  it('stops with the end of the network at the margin, in both directions', async () => {
    for (const direction of ['right', 'down'] as const) {
      const page = await editor({ direction, opensOn: 'first' });
      const hand = await holdAt(page, PANE.width - 101, PANE.height - 101);
      const { box } = page
        .findComponent(VueFlow)
        .props('nodes')!
        .reduce(
          (all, each) => {
            const { x, y } = shownAt(page, each.id);
            const { width, height } = each.data.staged.size;
            const { zoom } = viewport(page);
            return {
              box: {
                right: Math.max(all.box.right, x + width * zoom),
                foot: Math.max(all.box.foot, y + height * zoom),
              },
            };
          },
          { box: { right: 0, foot: 0 } },
        );
      const end = direction === 'right' ? box.right : box.foot;
      expect(end).toBeCloseTo(PANE.width - margin, 0);
      const asked = vi.spyOn(globalThis, 'requestAnimationFrame');
      vi.advanceTimersByTime(FRAME * 4);
      expect(asked).not.toHaveBeenCalled();
      asked.mockRestore();
      await hand.up();
    }
  });

  it('stops at the start too, and never takes back a view that is past an end', async () => {
    const page = await down({ opensOn: 'first' });
    await scroll(page, { deltaX: 400, deltaY: 300 });
    const hand = await holdAt(page, -100, -100);
    const at = viewport(page);
    expect([at.x, at.y]).toEqual([expect.closeTo(margin), expect.closeTo(margin)]);
    await hand.up();
    await scroll(page, { deltaY: -200 });
    const past = viewport(page);
    const again = await holdAt(page, 0, -100);
    expect(viewport(page).y).toBe(past.y);
    await again.up();
  });
});
