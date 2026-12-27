import { VueFlow } from '@vue-flow/core';
import type { ViewportTransform } from '@vue-flow/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FRAME,
  IDS,
  STAGES,
  editor,
  frame,
  goalOf,
  lastPlace,
  node,
  press,
  pressCanvas,
  settle,
  through,
} from '../../test/gliding-editor.ts';
import { askLessMotion } from '../../test/motion.ts';
import {
  PANE,
  REM,
  drawn,
  grip,
  resizePane,
  useStagedPages,
  viewport,
} from '../../test/staged-editor.ts';
import type { Page } from '../../test/staged-editor.ts';
import { EVERY_MARGIN, EVERY_ZOOM } from './far-look.ts';
import { GLIDE, LONGEST_FRAME } from './glide.ts';
import { ZOOM_STEP } from './network.ts';
import { FAR_ZOOM } from './stage-layout.ts';

const EVERY = { x: EVERY_MARGIN * REM, y: EVERY_MARGIN * REM, zoom: EVERY_ZOOM };
useStagedPages();
beforeEach(() => askLessMotion(false));

const zoomIn = (page: Page) => page.find('button[aria-label="Zoom in"]');
const zoomOut = (page: Page) => page.find('button[aria-label="Zoom out"]');
const marked = (page: Page) =>
  page.findAll('nav [aria-current]').map((each) => each.text().replace(/^\d/, ''));
/** Goes to a stage, and gives where the view is two frames later, on its way there. */
async function onTheWay(page: Page, name: string) {
  await press(page, name);
  await frame();
  await frame();
  const now = viewport(page);
  expect(lastPlace(page)).not.toEqual([now]);
  return now;
}
/** The middle of a node, as the pane shows it. */
function middleOf(page: Page, id: string) {
  const nodes = page.findComponent(VueFlow).props('nodes')!;
  const { x, y, zoom } = viewport(page);
  const box = nodes.find((each) => each.id === id)!;
  const stage = nodes.find((each) => each.id === box.parentNode)!;
  const { width, height } = box.data.staged.size;
  return {
    x: x + (stage.position.x + box.position.x + width / 2) * zoom,
    y: y + (stage.position.y + box.position.y + height / 2) * zoom,
    zoom,
  };
}
const away = (one: { x: number; y: number }, other: { x: number; y: number }) =>
  Math.hypot(one.x - other.x, one.y - other.y);
/** The way from each place to the next one, as lengths. */
const stepsOf = (places: { x: number; y: number }[]) =>
  places.slice(1).map((place, at) => away(places[at]!, place));

/** Expects the first view to fit again in a larger pane, as it does where nobody moved it. */
async function expectFirstAsPaneGrows(page: Page) {
  const size = { width: 900, height: 400 };
  await resizePane(size);
  const seen = viewport(page);
  await resizePane(PANE);
  const other = await editor({ opensOn: 'first' });
  await resizePane(size);
  expect(seen).toEqual(viewport(other));
}

async function wheel(page: Page, init: { deltaY: number; ctrlKey?: boolean }) {
  const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init });
  Object.defineProperty(event, 'ctrlKey', { value: init.ctrlKey ?? false });
  Object.defineProperty(event, 'clientX', { value: 0 });
  Object.defineProperty(event, 'clientY', { value: 0 });
  page.find('.vue-flow__pane').element.dispatchEvent(event);
  await drawn();
}

/** Shows what has the focus so far past the right edge of the pane, and the pane where it stands. */
const focusPast = (by: number) =>
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this === document.activeElement
      ? new DOMRect(PANE.width + by, 100, 100, 50)
      : new DOMRect(0, 0, PANE.width, PANE.height);
  });
/** Presses an arrow by keyboard, as a browser tells of it. */
async function goByKey(page: Page, name: string) {
  const arrow = page.find(`button[aria-label="On to ${name}"]`);
  await arrow.trigger('keydown', { key: 'Enter' });
  await arrow.trigger('click', { detail: 0 });
}

describe('the glide of the view over stages', () => {
  it('goes to a stage in a quarter of a second, fast at first, and stops where it says', async () => {
    const goal = await goalOf((page) => press(page, 'Label third'), { opensOn: 'first' });
    const page = await editor({ opensOn: 'first' });
    const from = viewport(page);
    await press(page, 'Label third');
    expect(viewport(page)).toEqual(from);
    const seen = [from, ...(await settle(page))];
    expect(seen.at(-1)).toEqual(goal);
    const moving = stepsOf(seen).filter((step) => step > 0);
    expect(moving.length).toBeGreaterThanOrEqual(Math.floor(GLIDE / FRAME));
    expect(moving.length).toBeLessThanOrEqual(Math.ceil(GLIDE / FRAME) + 1);
    expect(moving).toEqual(moving.toSorted((one, other) => other - one));
  });

  it('marks the stage pressed from the first moment, and no stage on the way', async () => {
    const page = await editor({ opensOn: 'first' });
    await press(page, 'Label fourth');
    expect(marked(page)).toEqual(['Label fourth']);
    expect(new Set((await through(page, marked)).flat())).toEqual(new Set(['Label fourth']));
    await press(page, 'Everything');
    expect(new Set((await through(page, marked)).flat())).toEqual(new Set(['Everything']));
  });

  it('keeps the box nearest to the middle steady to Everything, as the boxes swap to their titles', async () => {
    const page = await editor();
    page.vm.showBox('third-2');
    await settle(page);
    const from = middleOf(page, 'third-3');
    await press(page, 'Everything');
    const seen = [from, ...(await through(page, (now) => middleOf(now, 'third-3')))];
    expect(viewport(page)).toEqual(EVERY);
    const swap = seen.findIndex(({ zoom }) => zoom < FAR_ZOOM);
    expect(swap).toBeGreaterThan(0);
    // Its top edge stays, and its height goes by what it shows.
    expect(Math.abs(seen[swap]!.x - seen[swap - 1]!.x)).toBeLessThan(1);
    expect(stepsOf(seen)[swap - 1]).toBeLessThan(REM);
  });

  it('glides to Everything over stages that hold no boxes', async () => {
    const nodes = IDS.map((id) => node(id, { kind: 'stage', nodes: [] }));
    const page = await editor({ nodes });
    await press(page, 'Label second');
    await settle(page);
    const stage = viewport(page);
    await press(page, 'Everything');
    await frame();
    expect(viewport(page)).not.toEqual(EVERY);
    expect(viewport(page)).not.toEqual(stage);
    await settle(page);
    expect(viewport(page)).toEqual(EVERY);
  });

  it('goes on from where it was after a frame that takes longer than the glide', async () => {
    const page = await editor({ opensOn: 'first' });
    let draw: FrameRequestCallback | undefined;
    vi.stubGlobal('requestAnimationFrame', (next: FrameRequestCallback) => {
      draw = next;
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    const run = async (now: number) => {
      draw!(now);
      await drawn();
      return viewport(page).x;
    };
    await press(page, 'Label fourth');
    const first = await run(0);
    const late = await run(GLIDE * 5);
    const next = await run(GLIDE * 5 + LONGEST_FRAME);
    expect(late).toBeLessThan(first);
    expect(next).toBeLessThan(late);
    expect(lastPlace(page)).not.toEqual([viewport(page)]);
  });

  it('keeps the box steady from Everything, as the boxes swap to their forms', async () => {
    const page = await editor();
    const from = middleOf(page, 'third-1');
    page.vm.showBox('third-1');
    const seen = [from, ...(await through(page, (now) => middleOf(now, 'third-1')))];
    const steps = stepsOf(seen);
    const swap = seen.findIndex(({ zoom }) => zoom >= FAR_ZOOM);
    // The way there takes its longest step first, so the swap adds no jump of its own to it.
    const whole = away(from, seen.at(-1)!);
    expect(steps[swap - 1]).toBeLessThan(whole / 4 + REM);
  });

  it('zooms a step for each quick press, and goes on from where the view is', async () => {
    const page = await editor({ opensOn: 'first', maxZoom: 4 });
    const { zoom } = viewport(page);
    const seen: ViewportTransform[] = [viewport(page)];
    for (let times = 0; times < 3; times += 1) {
      await zoomIn(page).trigger('click');
      expect(viewport(page)).toEqual(seen.at(-1));
      await frame();
      await frame();
      seen.push(viewport(page));
    }
    expect(seen.at(-1)!.zoom).toBeLessThan(zoom * ZOOM_STEP ** 2);
    seen.push(...(await settle(page)));
    expect(seen.at(-1)!.zoom).toBeCloseTo(zoom * ZOOM_STEP ** 3);
    const zooms = seen.map((each) => each.zoom);
    expect(zooms).toEqual(zooms.toSorted((one, other) => one - other));
  });

  it('shows every stage on the last of quick presses of Zoom out', async () => {
    const page = await editor({ opensOn: 'first' });
    for (let times = 0; times < 6; times += 1) {
      await zoomOut(page).trigger('click');
    }
    expect(marked(page)).toEqual(['Everything']);
    await settle(page);
    expect(viewport(page)).toEqual(EVERY);
    expect(lastPlace(page)).toEqual(['every']);
  });

  it('turns back from the middle of the way to the stage pressed next', async () => {
    const goal = await goalOf((page) => press(page, 'Label second'), { opensOn: 'first' });
    const page = await editor({ opensOn: 'first' });
    await press(page, 'Label fourth');
    await frame();
    await frame();
    await frame();
    const middle = viewport(page);
    await press(page, 'Label second');
    expect(viewport(page)).toEqual(middle);
    expect((await settle(page)).at(-1)).toEqual(goal);
  });

  it('stops for a scroll, which pans from where the view is', async () => {
    const page = await editor({ opensOn: 'first' });
    const before = await onTheWay(page, 'Label fourth');
    await wheel(page, { deltaY: 90 });
    const after = viewport(page);
    expect(after.x).toBe(before.x);
    expect(after.y).toBeLessThan(before.y);
    expect(await settle(page)).toEqual(expect.arrayContaining([after]));
    expect(viewport(page)).toEqual(after);
    expect(lastPlace(page)).toEqual([after]);
    await resizePane({ width: 900, height: 400 });
    expect(viewport(page)).toEqual(after);
  });

  it('stops for a pinch, also one that can zoom no further', async () => {
    const page = await editor({ opensOn: 'first', maxZoom: 1 });
    await zoomIn(page).trigger('click');
    await settle(page);
    const before = await onTheWay(page, 'Label fourth');
    await wheel(page, { deltaY: -90, ctrlKey: true });
    const after = viewport(page);
    expect(after.zoom).toBeGreaterThanOrEqual(before.zoom);
    await settle(page);
    expect(viewport(page)).toEqual(after);
  });

  it('stops under a press on the canvas, and stays there', async () => {
    const page = await editor({ opensOn: 'first' });
    const before = await onTheWay(page, 'Label fourth');
    await pressCanvas(page);
    await settle(page);
    expect(viewport(page)).toEqual(before);
    expect(lastPlace(page)).toEqual([before]);
  });

  it('stops as the keys lift a box', async () => {
    const page = await editor({ opensOn: 'first' });
    const before = await onTheWay(page, 'Label second');
    await grip(page, 'Label first-1').trigger('keydown', { key: ' ' });
    await settle(page);
    expect(viewport(page)).toEqual(before);
  });

  it('fits Everything again at once as the pane changes size, also on the way there', async () => {
    const page = await editor({ opensOn: 'first' });
    await press(page, 'Everything');
    await frame();
    expect(viewport(page).zoom).toBeGreaterThan(FAR_ZOOM);
    await resizePane({ width: 900, height: 400 });
    expect(viewport(page)).toEqual(EVERY);
    const [seen] = await settle(page);
    expect(seen).toEqual(EVERY);
    expect(lastPlace(page)).toEqual(['every']);
  });

  it('keeps its first view again once it is back there, also as the pane changes size', async () => {
    const page = await editor({ opensOn: 'first' });
    await press(page, 'Label fourth');
    await settle(page);
    expect(lastPlace(page)).toEqual([viewport(page)]);
    await press(page, 'Label first');
    await settle(page);
    expect(lastPlace(page)).toEqual([undefined]);
    await expectFirstAsPaneGrows(page);
  });

  it('keeps its first view after a press on the canvas before the first frame', async () => {
    const page = await editor({ opensOn: 'first' });
    await press(page, 'Label fourth');
    await pressCanvas(page);
    expect(lastPlace(page)).toEqual([undefined]);
    await expectFirstAsPaneGrows(page);
  });

  it('opens on its first view, and fits it again, with no glide', async () => {
    const page = await editor({ opensOn: 'second' });
    const opened = viewport(page);
    expect((await settle(page)).every(({ x }) => x === opened.x)).toBe(true);
    await resizePane({ width: 900, height: 400 });
    const fitted = viewport(page);
    expect(fitted).not.toEqual(opened);
    expect((await settle(page)).every(({ x }) => x === fitted.x)).toBe(true);
    expect(page.emitted('update:stagesPlace')).toBeUndefined();
  });

  it('goes at once to a box that the app names as the network opens', async () => {
    const goal = await goalOf((page) => Promise.resolve(page.vm.showBox('third-1')));
    const page = await editor({ nodes: [] });
    page.vm.showBox('third-1');
    await page.setProps({ nodes: STAGES });
    await drawn();
    expect(viewport(page)).toEqual(goal);
  });

  it('goes at once to a box whose row takes the focus', async () => {
    const goal = await goalOf((page) => Promise.resolve(page.vm.showBox('third-1')));
    const page = await editor();
    page.vm.showRow('third-1', 'salt');
    await drawn();
    expect(viewport(page)).toEqual(goal);
  });

  it('goes there at once for a person who asks for less motion', async () => {
    const page = await editor({ opensOn: 'first' });
    askLessMotion(true);
    await press(page, 'Everything');
    await drawn();
    expect(viewport(page)).toEqual(EVERY);
  });

  it('draws no frame once the editor has gone', async () => {
    const page = await editor({ opensOn: 'first' });
    const waiting = vi.getTimerCount();
    await press(page, 'Everything');
    expect(vi.getTimerCount()).toBe(waiting + 1);
    page.unmount();
    expect(vi.getTimerCount()).toBeLessThanOrEqual(waiting);
  });

  describe('and the focus', () => {
    it.each([true, false])(
      'goes to the stage of an arrow by keyboard, whose focus pans nothing, less motion: %s',
      async (less) => {
        const goal = await goalOf((page) => press(page, 'Label second'), { opensOn: 'first' });
        const page = await editor({ opensOn: 'first' });
        askLessMotion(less);
        focusPast(300);
        await goByKey(page, 'Label second');
        expect(document.activeElement).toBe(
          page.find('[data-frame="second"] [data-stage-name]').element,
        );
        await settle(page);
        expect(viewport(page)).toEqual(goal);
      },
    );

    it('stops for a focus that Tab moves on the way, and shows that at once', async () => {
      const page = await editor({ opensOn: 'first' });
      focusPast(300);
      await goByKey(page, 'Label second');
      await frame();
      const before = viewport(page);
      const next = page.find<HTMLElement>('[data-node="second-1"] [data-choose]');
      await next.trigger('keydown', { key: 'Tab' });
      next.element.focus();
      await drawn();
      const after = viewport(page);
      expect(after.x).toBeCloseTo(before.x - 400 - REM);
      await settle(page);
      expect(viewport(page)).toEqual(after);
    });

    it('stops for a focus that Tab moves to what shows already', async () => {
      const page = await editor({ opensOn: 'first' });
      const before = await onTheWay(page, 'Label fourth');
      focusPast(-200);
      const next = page.find<HTMLElement>('[data-node="first-1"] [data-choose]');
      await next.trigger('keydown', { key: 'Tab' });
      next.element.focus();
      await settle(page);
      expect(viewport(page)).toEqual(before);
    });
  });
});
