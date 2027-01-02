import { mediaQueryList } from '@magicians/config/vitest/media-query';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { ref, toRaw } from 'vue';
import { usePanelDrag } from './usePanelDrag.ts';
import type { Group, Layout } from './layout.ts';
import { collapse } from './layout-fold.ts';
import type { WindowFit } from './window-rects.ts';
import { computeRects } from './layout-rects.ts';
import { groupOf, paneId } from './split-window.ts';
import { COPY_LEAVES } from './drag.ts';
import { addPanel, groupsOf, movePanel } from './layout.ts';
import { BASE_REM, pixels } from './sizes.ts';
import { first } from '../../test/split-app.ts';

const box = { x: 0, y: 0, w: 1200, h: 800 };
const MARKER = pixels().markerWidth;

const wide = (matches: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => mediaQueryList(query, matches));

type Options = Parameters<typeof usePanelDrag>[0];

function dragging(
  layout = first(),
  {
    land,
    leave,
    rules = () => ({ drawers: false, splits: true }),
    choose,
    groupName = (_, id) => `<${id}>`,
    grows,
    ...more
  }: Pick<WindowFit, 'grows'> &
    Partial<
      Pick<
        Options,
        'land' | 'leave' | 'rules' | 'choose' | 'groupName' | 'carries' | 'copies' | 'elsewhere'
      >
    > = {},
) {
  const held = ref<Layout>(layout);
  const drag = usePanelDrag({
    ...more,
    leave,
    ...(choose ? { choose } : {}),
    layout: held,
    fit: () => ({ box, fold: true, keep: 'page', rem: BASE_REM, grows }),
    title: (panel) => panel.toUpperCase(),
    groupName,
    rules,
    ...(land ? { land } : {}),
  });
  const tab = document.createElement('button');
  const capture = vi.fn<(id: number) => void>();
  tab.setPointerCapture = capture;
  document.body.append(tab);
  tab.addEventListener('pointerdown', (event) => drag.press(event, 'b'));
  const bar = document.createElement('div');
  bar.setPointerCapture = capture;
  document.body.append(bar);
  bar.addEventListener('pointerdown', (event) => drag.pressGroup(event, 'right'));
  const at = (type: string, x: number, y: number, button = 0) =>
    tab.dispatchEvent(new PointerEvent(type, { bubbles: true, button, clientX: x, clientY: y }));
  const onBar = (type: string, x: number, y: number) =>
    bar.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y }));
  return { held, drag, tab, at, onBar, capture };
}
const centre = () => computeRects(first(), box).nodes.page!;
/** Rules that keep `a` in the window, and let every other panel leave it. */
const allButA = (panel: string) => ({ leaves: panel !== 'a' });

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const point = (x: number, y: number) => ({ x, y, screenX: x, screenY: y });

describe('usePanelDrag, over the group that the tab is in', () => {
  it('names the group by the tab that goes on in it, not by the one carried', () => {
    wide(true);
    const layout = movePanel(first(), 'b', { kind: 'tab', groupId: 'page' });
    expect(groupOf(layout, 'b')).toMatchObject({ id: 'page', active: 'b' });
    const { at, drag } = dragging(layout, {
      groupName: (now, id) => groupsOf(now.root).find((each) => each.id === id)!.active!,
    });
    const { x, y, h } = computeRects(layout, box).nodes.page!;
    at('pointerdown', x + 5, y + 5);
    at('pointermove', x + 60, y + h / 2);
    at('pointermove', x + 30, y + h / 2);
    expect(drag.picture.value!.says).toBe('Sits on the left of page');
    at('pointercancel', x + 30, y + h / 2);
  });
});

describe('usePanelDrag, beside a group that shows what the drag carries', () => {
  it('names the group by its place, and never the tab against itself', () => {
    wide(true);
    const { at, drag } = dragging(first(), { groupName: () => 'B' });
    const { nodes } = computeRects(first(), box);
    const says = (group: 'page' | 'right') => {
      const { x, y, w, h } = nodes[group]!;
      const [px, py] = [x + w * 0.1, y + h / 2];
      at('pointerdown', 1, 1);
      at('pointermove', px + 9, py);
      at('pointermove', px, py);
      const { says: said, title } = drag.picture.value!;
      at('pointercancel', px, py);
      return [title, said];
    };
    expect(says('page')).toEqual(['B', 'Sits on the left of the other group']);
    expect(says('right')).toEqual(['B', 'Sits on the left of its own group']);
  });
});

describe('usePanelDrag, for a thing from outside the layout', () => {
  it('shows where it lands, and gives the place, until the app lets it go', () => {
    wide(true);
    const { held, drag } = dragging();
    const before = held.value;
    const { x, y, w, h } = centre();
    expect(drag.bring('Install', point(x + w - 2, y + h / 2))).toMatchObject({
      kind: 'split',
      groupId: 'page',
      side: 'right',
    });
    expect(drag.picture.value).toMatchObject({
      title: 'Install',
      says: 'Sits on the right of <page>',
    });
    expect(held.value).toBe(before);
    expect(drag.bring('Install', point(-10, -10))).toBeUndefined();
    expect(drag.picture.value).toBeUndefined();
    drag.bring('Install', point(x + w / 2, y + h / 2));
    drag.letGo();
    expect(drag.picture.value).toBeUndefined();
  });

  it('says the drop in another window, and shows nothing in a narrow one', () => {
    wide(true);
    const { drag } = dragging();
    const away = { says: 'Opens in the window of History', window: 'history' };
    expect(drag.bring('Install', point(5, 6), away)).toBeUndefined();
    expect(drag.picture.value).toMatchObject({
      says: away.says,
      rect: undefined,
      away: { window: 'history', screenX: 5, screenY: 6 },
    });
    drag.letGo();
    wide(false);
    expect(drag.bring('Install', point(5, 6))).toBeUndefined();
    expect(drag.picture.value).toBeUndefined();
  });
});

describe('usePanelDrag', () => {
  it('carries a panel once pressed and moved, shows where it lands, and splits a group there on letting go', () => {
    wide(true);
    const { held, drag, at, capture } = dragging();
    const { x, y, w, h } = centre();
    at('pointerdown', 10, 10);
    expect(capture).toHaveBeenCalled();
    at('pointermove', 12, 11);
    expect(drag.carriedPanel.value).toBeUndefined();
    at('pointermove', x + w / 2, y + h * 0.9);
    expect(drag.carriedPanel.value).toBe('b');
    expect(drag.carriedGroup.value).toBeUndefined();
    expect(document.documentElement.dataset.carrying).toBe('');
    expect(drag.picture.value).toMatchObject({ says: 'Sits below <page>', title: 'B' });
    expect(drag.picture.value!.rect).toBeDefined();
    const selecting = new Event('selectstart', { cancelable: true });
    document.dispatchEvent(selecting);
    expect(selecting.defaultPrevented).toBe(true);
    at('pointerup', x + w / 2, y + h * 0.9);
    const under = groupOf(held.value, 'b')!;
    expect(under.panels).toEqual(['b']);
    expect(held.value.root).toMatchObject({ children: [{}, { dir: 'column' }, {}] });
    expect(drag.carriedPanel.value).toBeUndefined();
    expect(drag.picture.value).toBeUndefined();
    // The page stays marked until the pointer moves on, so the drop shows no tooltip.
    expect(document.documentElement.dataset.carrying).toBe('');
    globalThis.dispatchEvent(new PointerEvent('pointermove'));
    expect(document.documentElement.dataset.carrying).toBeUndefined();
  });

  it('has the app choose a tab dropped in the window, once it is its group’s active tab', () => {
    wide(true);
    const chosen: (string | null)[] = [];
    const { held, at } = dragging(first(), {
      choose: (panel) => chosen.push(groupOf(held.value, panel)!.active),
    });
    const { x, y, w, h } = centre();
    at('pointerdown', 10, 10);
    at('pointermove', x + w / 2, y + h / 2);
    at('pointerup', x + w / 2, y + h / 2);
    expect(chosen).toEqual(['b']);
  });

  it('lands among the tabs of a scrolled bar where the person sees them', () => {
    wide(true);
    const { held, at } = dragging();
    const right = computeRects(first(), box).groups.find(({ id }) => id === 'right')!;
    const [tab] = right.tabs;
    const pane = document.createElement('div');
    pane.id = paneId('right');
    const cell = document.createElement('div');
    cell.dataset.panelTab = tab!.panel;
    const { x, y, w, h } = tab!.rect;
    cell.getBoundingClientRect = () => new DOMRect(x - w, y, w, h);
    pane.append(cell);
    document.body.append(pane);
    // Its first tab is out of sight, so the start of the bar is past that tab.
    at('pointerdown', 10, 10);
    at('pointermove', tab!.rect.x + 1, right.strip.y + 5);
    at('pointerup', tab!.rect.x + 1, right.strip.y + 5);
    expect(groupOf(held.value, 'b')!.panels.indexOf('b')).toBe(1);
  });

  it('marks the place among a group’s tabs it joins, and says where nothing takes it', () => {
    wide(true);
    const { drag, at } = dragging();
    const right = computeRects(first(), box).groups.find(({ id }) => id === 'right')!;
    const [one] = right.tabs;
    at('pointerdown', 10, 10);
    at('pointermove', one!.rect.x + 1, one!.rect.y + 2);
    expect(drag.picture.value!.marker).toMatchObject({
      x: one!.rect.x - MARKER / 2,
      w: MARKER,
    });
    at('pointermove', right.tabs.at(-1)!.rect.x + right.tabs.at(-1)!.rect.w - 1, one!.rect.y + 2);
    const last = right.tabs.at(-1)!.rect;
    expect(drag.picture.value!.marker!.x).toBe(last.x + last.w - MARKER / 2);
    const { x, y, w, h } = centre();
    at('pointermove', x + w / 2, y + h / 2);
    expect(drag.picture.value).toMatchObject({ says: 'Joins <page> as a tab' });
    at('pointermove', -5, -5);
    expect(drag.picture.value).toMatchObject({ says: 'Stays where it was', rect: undefined });
  });

  it('leaves everything as it was on Escape, a cancelled pointer, or a click', () => {
    wide(true);
    const { held, drag, at, tab } = dragging();
    const before = structuredClone(toRaw(held.value));
    const { x, y, w, h } = centre();
    at('pointerdown', 10, 10);
    at('pointermove', x + w * 0.1, y + h / 2);
    const other = new KeyboardEvent('keydown', { key: 'a', cancelable: true });
    globalThis.dispatchEvent(other);
    expect(drag.carriedPanel.value).toBe('b');
    const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    globalThis.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(drag.carriedPanel.value).toBeUndefined();
    at('pointerup', x + w * 0.1, y + h / 2);
    expect(held.value).toEqual(before);
    at('pointerdown', 10, 10);
    at('pointermove', x + w * 0.1, y + h / 2);
    tab.dispatchEvent(new PointerEvent('pointercancel'));
    expect(held.value).toEqual(before);
    // A press that barely moves is a click: Escape and a release leave it so.
    at('pointerdown', 10, 10);
    globalThis.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    at('pointerup', 11, 11);
    at('pointerdown', 10, 10);
    tab.dispatchEvent(new PointerEvent('pointercancel'));
    expect(drag.carriedPanel.value).toBeUndefined();
    expect(held.value).toEqual(before);
  });

  it('carries nothing on another button, in a narrow window, or from what is not an element', () => {
    wide(true);
    const { drag, at } = dragging();
    at('pointerdown', 10, 10, 2);
    at('pointermove', 400, 400);
    expect(drag.carriedPanel.value).toBeUndefined();
    wide(false);
    at('pointerdown', 10, 10);
    at('pointermove', 400, 400);
    expect(drag.carriedPanel.value).toBeUndefined();
    wide(true);
    drag.press(new PointerEvent('pointerdown', { button: 0 }), 'b');
    expect(drag.carriedPanel.value).toBeUndefined();
  });
});

describe('usePanelDrag at the window’s edge', () => {
  it('splits the whole window along the edge, and lands as the app says', () => {
    wide(true);
    const land = vi.fn<(layout: Layout) => Layout>((layout) => layout);
    const { drag, at } = dragging(first(), { land });
    at('pointerdown', 10, 10);
    at('pointermove', 600, 795);
    expect(drag.picture.value).toMatchObject({
      says: 'Sits along the bottom of the window',
      rect: { x: 0, y: 400, w: 1200, h: 400 },
    });
    at('pointerup', 600, 795);
    expect(land).toHaveBeenCalledWith(
      expect.anything(),
      'b',
      { kind: 'edge', side: 'bottom' },
      'b',
    );
  });

  it('takes the half of the window on the left or the right edge', () => {
    wide(true);
    const { drag, at } = dragging();
    at('pointerdown', 10, 10);
    at('pointermove', 5, 400);
    expect(drag.picture.value).toMatchObject({
      says: 'Sits along the left of the window',
      rect: { x: 0, y: 0, w: 600, h: 800 },
    });
    at('pointermove', 1195, 400);
    expect(drag.picture.value).toMatchObject({
      says: 'Sits along the right of the window',
      rect: { x: 600, y: 0, w: 600, h: 800 },
    });
  });
});

describe('usePanelDrag with a whole group', () => {
  it('carries the group by its tab bar, named for its tab, and moves it whole', () => {
    wide(true);
    const { held, drag, onBar } = dragging();
    const { x, y, w, h } = centre();
    onBar('pointerdown', 10, 10);
    onBar('pointermove', x + w * 0.1, y + h / 2);
    expect(drag.carried.value).toEqual({ kind: 'group', groupId: 'right' });
    expect(drag.carriedPanel.value).toBeUndefined();
    expect(drag.carriedGroup.value).toBe('right');
    expect(drag.carriedPanel.value).toBeUndefined();
    expect(drag.picture.value).toMatchObject({ says: 'Sits on the left of <page>', title: 'A' });
    onBar('pointerup', x + w * 0.1, y + h / 2);
    expect(groupOf(held.value, 'b')).toMatchObject({ id: 'right', panels: ['a', 'b'] });
    expect(held.value.root).toMatchObject({
      children: [{ id: 'left' }, { id: 'right' }, { id: 'page' }],
    });
  });

  it('stays where it was on its own body, and for a group that is gone', () => {
    wide(true);
    const { held, drag, onBar } = dragging();
    const before = structuredClone(toRaw(held.value));
    const right = computeRects(first(), box).nodes.right!;
    onBar('pointerdown', 10, 10);
    onBar('pointermove', right.x + right.w / 2, right.y + right.h / 2);
    expect(drag.picture.value).toMatchObject({ says: 'Stays where it was', rect: undefined });
    onBar('pointerup', right.x + right.w / 2, right.y + right.h / 2);
    expect(held.value).toEqual(before);
    held.value = {
      ...before,
      root: before.root.type === 'split' ? before.root.children[0]! : before.root,
    };
    onBar('pointerdown', 10, 10);
    onBar('pointermove', 600, 400);
    expect(drag.picture.value).toMatchObject({ says: 'Stays where it was', title: '<right>' });
    onBar('pointerup', 600, 400);
  });
});

/** An app whose page alone takes the room of a folded part. */
const pageGrows = ({ id }: Group) => id === 'page';

const widthIn = (layout: Layout, id: string) =>
  computeRects(layout, box, { grows: pageGrows }).nodes[id]!.w;

describe('usePanelDrag beside a folded part, where one group grows', () => {
  it('lands a tab and a whole group at the half that the picture shows', () => {
    wide(true);
    const layout = collapse(addPanel(first(), 'z', { kind: 'edge', side: 'right' }), 'left');
    for (const whole of [false, true]) {
      const { held, drag, at, onBar } = dragging(layout, { grows: pageGrows });
      const { x, y, w, h } = computeRects(layout, box, { grows: pageGrows }).nodes.page!;
      const move = whole ? onBar : at;
      move('pointerdown', 1, 1);
      move('pointermove', x + w - 9, y + h / 2);
      move('pointermove', x + w - 2, y + h / 2);
      expect(drag.picture.value!.rect!.w).toBeCloseTo(w / 2, -1);
      move('pointerup', x + w - 2, y + h / 2);
      const id = groupOf(toRaw(held.value), 'b')!.id;
      expect(Math.abs(widthIn(held.value, id) - (w - pixels().gutter) / 2)).toBeLessThanOrEqual(1);
    }
  });
});

describe('usePanelDrag in an app that puts a drop in a drawer', () => {
  it('leaves the groups as the app has them', () => {
    wide(true);
    const { held, at } = dragging(first(), {
      land: (now, panel) => movePanel(now, panel, { kind: 'drawer', edge: 'left' }),
    });
    const { x, y, w, h } = centre();
    at('pointerdown', 1, 1);
    at('pointermove', x + w - 9, y + h / 2);
    at('pointerup', x + w - 2, y + h / 2);
    expect(held.value.drawers.left.panels).toEqual(['b']);
    expect(groupsOf(held.value.root).map(({ id }) => id)).toEqual(['left', 'page', 'right']);
  });
});

describe('usePanelDrag with a lasting group', () => {
  it('never joins it to other tabs, as it would go, and names it by its group with no tabs', () => {
    wide(true);
    const start = structuredClone(first());
    const right = groupsOf(start.root).find(({ id }) => id === 'right')!;
    Object.assign(right, { lasting: true, panels: [], active: null });
    const { drag, onBar } = dragging(start);
    const left = computeRects(first(), box).groups.find(({ id }) => id === 'left')!;
    onBar('pointerdown', 10, 10);
    onBar('pointermove', left.strip.x + 4, left.strip.y + 4);
    expect(drag.picture.value).toMatchObject({ says: 'Stays where it was', title: '<right>' });
    onBar('pointerup', left.strip.x + 4, left.strip.y + 4);
  });
});

describe('usePanelDrag out of the window', () => {
  it('gives what is dropped outside a window of its own, where the app can, and says so', () => {
    wide(true);
    const leave = vi.fn<NonNullable<Options['leave']>>();
    const { held, drag, at } = dragging(first(), { leave });
    const before = structuredClone(toRaw(held.value));
    at('pointerdown', 10, 10);
    for (const [x, y] of [
      [-5, 400],
      [600, -5],
      [600, 900],
      [1300, 400],
    ] as const) {
      at('pointermove', x, y);
      expect(drag.picture.value).toMatchObject({ says: 'Opens in a window of its own' });
    }
    at('pointerup', 1300, 400);
    expect(leave).toHaveBeenCalledWith(
      { kind: 'panel', panel: 'b', panels: ['b'] },
      expect.objectContaining({ x: 1300, y: 400 }),
    );
    expect(held.value).toEqual(before);
  });

  it('leaves a panel that stays in the window where it was, dropped outside', () => {
    wide(true);
    const leave = vi.fn<NonNullable<Options['leave']>>();
    const { held, drag, at } = dragging(first(), { leave, rules: () => ({ leaves: false }) });
    const before = structuredClone(toRaw(held.value));
    at('pointerdown', 10, 10);
    at('pointermove', 1300, 400);
    expect(drag.picture.value).toMatchObject({ says: 'Stays where it was' });
    at('pointerup', 1300, 400);
    expect(leave).not.toHaveBeenCalled();
    expect(held.value).toEqual(before);
  });

  it('gives a whole group dropped outside a window of its own, and says so', () => {
    wide(true);
    const leave = vi.fn<NonNullable<Options['leave']>>();
    const { held, drag, onBar } = dragging(first(), { leave });
    const before = structuredClone(toRaw(held.value));
    onBar('pointerdown', 10, 10);
    onBar('pointermove', 1300, 400);
    expect(drag.picture.value).toMatchObject({ says: 'Opens in a window of its own' });
    onBar('pointerup', 1300, 400);
    expect(leave).toHaveBeenCalledWith(
      { kind: 'group', groupId: 'right' },
      expect.objectContaining({ x: 1300, y: 400 }),
    );
    expect(held.value).toEqual(before);
  });

  it('leaves a whole group where it was, dropped outside, while a tab of it stays', () => {
    wide(true);
    const leave = vi.fn<NonNullable<Options['leave']>>();
    const { held, drag, onBar } = dragging(first(), { leave, rules: allButA });
    const before = structuredClone(toRaw(held.value));
    onBar('pointerdown', 10, 10);
    onBar('pointermove', 1300, 400);
    expect(drag.picture.value).toMatchObject({ says: 'Stays where it was' });
    onBar('pointerup', 1300, 400);
    expect(leave).not.toHaveBeenCalled();
    expect(held.value).toEqual(before);
  });

  it('leaves a group with no tabs where it was, dropped outside', () => {
    wide(true);
    const leave = vi.fn<NonNullable<Options['leave']>>();
    const empty = first();
    groupsOf(empty.root).find(({ id }) => id === 'right')!.panels = [];
    const { drag, onBar } = dragging(empty, { leave });
    onBar('pointerdown', 10, 10);
    onBar('pointermove', 1300, 400);
    expect(drag.picture.value).toMatchObject({ says: 'Stays where it was' });
    onBar('pointerup', 1300, 400);
    expect(leave).not.toHaveBeenCalled();
  });
});

/**
 * A drag whose tab is in another window of the app's, wide or narrow by its own size, and the
 * other windows' answer.
 */
function inAnotherWindow(
  elsewhere: Options['elsewhere'],
  { otherWide = true, mainWide = true } = {},
) {
  wide(mainWide);
  const held = ref<Layout>(first());
  const drag = usePanelDrag({
    layout: held,
    fit: () => ({ box, fold: true, keep: 'page', rem: BASE_REM }),
    title: (panel) => panel.toUpperCase(),
    groupName: (_, id) => `<${id}>`,
    elsewhere,
  });
  // Another window's page: its own document, in a window of its own.
  const other = document.implementation.createHTMLDocument('another window');
  const view = Object.assign(new EventTarget(), {
    document: other,
    // A window's own kinds of element, which the elements this page draws there are not.
    HTMLElement: class extends EventTarget {},
    matchMedia: (media: string) => ({ matches: otherWide, media }),
    getComputedStyle: (element: Element) => globalThis.getComputedStyle(element),
  });
  Object.defineProperty(other, 'defaultView', { value: view });
  const tab = other.body.appendChild(other.createElement('button'));
  tab.setPointerCapture = vi.fn<(id: number) => void>();
  tab.addEventListener('pointerdown', (event) => drag.press(event, 'b'));
  // Its page and the screen meet at its top left: the pointer moves in both.
  const at = (type: string, screenX: number, screenY: number) =>
    tab.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        clientX: screenX,
        clientY: screenY,
        screenX,
        screenY,
      }),
    );
  return { held, drag, at };
}

describe('usePanelDrag across the app’s windows', () => {
  it('reads a press in another window by where it is on the screen, and lands it here', () => {
    vi.stubGlobal('screenX', 100);
    vi.stubGlobal('screenY', 50);
    const { held, drag, at } = inAnotherWindow(undefined);
    const { x, y, w, h } = centre();
    at('pointerdown', 0, 0);
    // The window's top, from where its page starts, is past its title bar's room.
    const bar = globalThis.outerHeight - globalThis.innerHeight;
    at('pointermove', x + w / 2 + 100, y + h / 2 + 50 + bar);
    expect(drag.picture.value?.pointer).toEqual({ x: x + w / 2, y: y + h / 2 });
    at('pointerup', x + 4 + 100, y + h / 2 + 50 + bar);
    expect(held.value).not.toEqual(first());
  });

  it('gives a window of its own in front of this one the drop, inside this window too', () => {
    const drop = vi.fn<() => void>();
    // The other window sits over this one's middle.
    const elsewhere = vi.fn<NonNullable<Options['elsewhere']>>((_panel, at) =>
      at.screenX > 400 && at.screenX < 800
        ? { says: 'Joins HISTORY', drop, window: 'history' }
        : undefined,
    );
    const { held, drag, at } = inAnotherWindow(elsewhere);
    const bar = globalThis.outerHeight - globalThis.innerHeight;
    at('pointerdown', 0, 0);
    at('pointermove', 600, 300 + bar);
    expect(drag.picture.value).toMatchObject({ says: 'Joins HISTORY', rect: undefined });
    at('pointerup', 600, 300 + bar);
    expect(drop).toHaveBeenCalledOnce();
    expect(held.value).toEqual(first());
  });

  it('carries by the width of this window, which takes the drop, not the one that holds the tab', () => {
    const narrowThere = inAnotherWindow(undefined, { otherWide: false });
    narrowThere.at('pointerdown', 0, 0);
    narrowThere.at('pointermove', 300, 300);
    expect(narrowThere.drag.carried.value).toEqual({ kind: 'panel', panel: 'b', panels: ['b'] });
    narrowThere.at('pointerup', 300, 300);
    const narrowHere = inAnotherWindow(undefined, { mainWide: false });
    narrowHere.at('pointerdown', 0, 0);
    narrowHere.at('pointermove', 300, 300);
    expect(narrowHere.drag.carried.value).toBeUndefined();
  });

  it('gives a drop outside this window to another window that takes it, and says so', () => {
    const drop = vi.fn<() => void>();
    const elsewhere = vi.fn<NonNullable<Options['elsewhere']>>((_panel, at) =>
      at.screenX > 2000 ? { says: 'Joins HISTORY', drop, window: 'history' } : undefined,
    );
    const { held, drag, at } = inAnotherWindow(elsewhere);
    at('pointerdown', 0, 0);
    at('pointermove', 3000, 300);
    expect(drag.picture.value).toMatchObject({
      says: 'Joins HISTORY',
      away: { window: 'history', screenX: 3000, screenY: 300 },
    });
    expect(elsewhere).toHaveBeenLastCalledWith(
      { kind: 'panel', panel: 'b', panels: ['b'] },
      expect.objectContaining({ screenX: 3000 }),
    );
    at('pointerup', 3000, 300);
    expect(drop).toHaveBeenCalledOnce();
    expect(held.value).toEqual(first());
  });
});

const mac = () => vi.spyOn(globalThis.navigator, 'platform', 'get').mockReturnValue('MacIntel');
const together = () => movePanel(first(), 'b', { kind: 'tab', groupId: 'page' });
const bars = (layout: Layout) =>
  Object.fromEntries(groupsOf(layout.root).map(({ id, panels }) => [id, panels]));
/** A drag of `b` from its tab to a point, with Option held or not. */
function carry(drag: ReturnType<typeof dragging>, x: number, y: number, altKey = false) {
  const send = (type: string, atX: number, atY: number) =>
    drag.tab.dispatchEvent(
      new PointerEvent(type, { bubbles: true, clientX: atX, clientY: atY, altKey }),
    );
  send('pointerdown', 5, 5);
  send('pointermove', 60, 60);
  send('pointermove', x, y);
  return () => send('pointerup', x, y);
}

describe('usePanelDrag with several tabs, and with copies', () => {
  it('carries every chosen tab, and shows the one pressed where they land', () => {
    wide(true);
    const layout = together();
    const all = groupOf(layout, 'b')!.panels;
    const drag = dragging(layout, { carries: () => all });
    const right = computeRects(layout, box).nodes.right!;
    const drop = carry(drag, right.x + right.w / 2, right.y + right.h / 2);
    expect(drag.drag.carriedPanels.value).toEqual(all);
    expect(drag.drag.picture.value!.title).toBe(`${all.length} tabs`);
    drop();
    const landed = groupOf(drag.held.value, 'b')!;
    expect(landed.id).toBe('right');
    expect(landed.active).toBe('b');
    expect(landed.panels.slice(-all.length)).toEqual(all);
    expect(drag.drag.carriedPanels.value).toEqual([]);
  });

  it('splits no group with all of its own tabs', () => {
    wide(true);
    const layout = together();
    const drag = dragging(layout, { carries: () => groupOf(layout, 'b')!.panels });
    const { x, y, h } = computeRects(layout, box).nodes.page!;
    const drop = carry(drag, x + 10, y + h / 2);
    expect(drag.drag.picture.value!.says).toBe('Stays where it was');
    drop();
    expect(bars(drag.held.value)).toEqual(bars(layout));
  });

  it('leaves the tab with the copy key held, and lands a copy that it says', () => {
    wide(true);
    mac();
    const layout = together();
    const choose = vi.fn<(panel: string) => void>();
    const drag = dragging(layout, {
      choose,
      copies: { may: () => true, make: (panel) => `${panel}2` },
      land: (now, panel, target, was) => {
        expect(was).toBe('b');
        return addPanel(now, panel, target);
      },
    });
    const right = computeRects(layout, box).nodes.right!;
    const drop = carry(drag, right.x + right.w / 2, right.y + right.h / 2, true);
    expect(drag.drag.picture.value!.says).toBe('A copy joins <right> as a tab');
    drop();
    expect(groupOf(drag.held.value, 'b')!.id).toBe('page');
    expect(groupOf(drag.held.value, 'b2')!.id).toBe('right');
    expect(choose).toHaveBeenCalledWith('b2');
  });

  it('moves among the tabs of its own group, and a tab that has no copy, with the key held', () => {
    wide(true);
    mac();
    const layout = together();
    const make = vi.fn<(panel: string) => string>();
    const own = dragging(layout, { copies: { may: () => true, make } });
    const { x, y } = computeRects(layout, box).nodes.page!;
    carry(own, x + 2, y + 5, true)();
    expect(groupOf(own.held.value, 'b')!.panels[0]).toBe('b');
    const tool = dragging(layout, { copies: { may: () => false, make } });
    const right = computeRects(layout, box).nodes.right!;
    carry(tool, right.x + right.w / 2, right.y + right.h / 2, true)();
    expect(groupOf(tool.held.value, 'b')!.id).toBe('right');
    expect(make).not.toHaveBeenCalled();
  });

  it('gives a window outside every chosen tab, and says so for a copy', () => {
    wide(true);
    mac();
    const leave = vi.fn<NonNullable<Options['leave']>>();
    const elsewhere = vi.fn<NonNullable<Options['elsewhere']>>();
    const drag = dragging(together(), {
      leave,
      elsewhere,
      carries: () => ['a', 'b'],
      copies: { may: () => true, make: (panel) => panel },
    });
    const drop = carry(drag, 5000, 5000, true);
    expect(drag.drag.picture.value!.says).toBe(COPY_LEAVES);
    drop();
    expect(elsewhere.mock.calls.at(-1)![0]).toMatchObject({ panel: 'b', panels: ['a', 'b'] });
    expect(leave).toHaveBeenCalledWith(
      { kind: 'panel', panel: 'b', panels: ['a', 'b'] },
      expect.objectContaining({ copies: true }),
    );
  });
});
