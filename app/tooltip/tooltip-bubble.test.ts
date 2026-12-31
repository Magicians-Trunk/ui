import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MagiciansTooltipBubble from './MagiciansTooltipBubble.vue';
import {
  besideWhat,
  CLEARED_REM,
  CURSOR_HEIGHT,
  cursorAt,
  firstSide,
  placeTooltip,
  submenuItem,
  tooltipGap,
} from './place.ts';
import type { TooltipBy } from './tooltip-by.ts';
import type { Rect } from '../windowing/layout.ts';
import { BASE_REM } from '../windowing/sizes.ts';

const TOOLTIP_GAP = tooltipGap(BASE_REM);

const room = { w: 800, h: 600 };
const size = { w: 100, h: 20 };

describe('where a tooltip goes', () => {
  it('sits centred below its control', () => {
    expect(
      placeTooltip({ x: 300, y: 100, w: 40, h: 30 }, size, room, 'control', TOOLTIP_GAP),
    ).toStrictEqual({
      x: 270,
      y: 130 + TOOLTIP_GAP,
      ...size,
    });
  });

  it('keeps inside the side edges', () => {
    expect(placeTooltip({ x: 0, y: 100, w: 40, h: 30 }, size, room, 'control', TOOLTIP_GAP).x).toBe(
      0,
    );
    expect(
      placeTooltip({ x: 780, y: 100, w: 20, h: 30 }, size, room, 'control', TOOLTIP_GAP).x,
    ).toBe(700);
  });

  it('goes above a control near the bottom edge', () => {
    expect(
      placeTooltip({ x: 300, y: 560, w: 40, h: 30 }, size, room, 'control', TOOLTIP_GAP).y,
    ).toBe(560 - TOOLTIP_GAP - 20);
  });

  it('goes beside a control with no room above or below, and never over it', () => {
    const tall = { x: 300, y: 10, w: 40, h: 580 };
    expect(placeTooltip(tall, size, room, 'control', TOOLTIP_GAP)).toStrictEqual({
      x: 340 + TOOLTIP_GAP,
      y: 290,
      ...size,
    });
    expect(placeTooltip({ ...tall, x: 720 }, size, room, 'control', TOOLTIP_GAP).x).toBe(
      720 - TOOLTIP_GAP - 100,
    );
  });
});

/** What a control's tooltip sits beside, with no pointer. */
const by = (control: HTMLElement): TooltipBy => besideWhat(control).by;

/** An item's row across a list 200 wide. */
const row = (x: number, y = 200) => ({ x, y, w: 200, h: 24 });

/** Where a tooltip the pointer brought at `x`, `y` goes. */
const at = (x: number, y: number) =>
  placeTooltip(cursorAt({ x, y }), size, room, 'pointer', TOOLTIP_GAP);

describe('where a tooltip the pointer brought goes', () => {
  it('sits below the cursor and right of its hot spot, clear of the arrow', () => {
    expect(at(300, 100)).toStrictEqual({
      x: 300 + TOOLTIP_GAP,
      y: 100 + CURSOR_HEIGHT + TOOLTIP_GAP,
      ...size,
    });
  });

  it('flips above the hot spot at the bottom edge, and left of it at the right edge', () => {
    expect(at(300, 590)).toStrictEqual({
      x: 300 + TOOLTIP_GAP,
      y: 590 - TOOLTIP_GAP - 20,
      ...size,
    });
    expect(at(750, 100)).toStrictEqual({
      x: 750 - TOOLTIP_GAP - 100,
      y: 100 + CURSOR_HEIGHT + TOOLTIP_GAP,
      ...size,
    });
    expect(at(790, 595)).toStrictEqual({
      x: 790 - TOOLTIP_GAP - 100,
      y: 595 - TOOLTIP_GAP - 20,
      ...size,
    });
  });

  it('never covers the hot spot, wherever the pointer is', () => {
    for (const [x, y] of [
      [0, 0],
      [400, 300],
      [799, 0],
      [0, 599],
      [799, 599],
    ] as const) {
      const box = at(x, y);
      const covers = x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h;
      expect(covers).toBe(false);
    }
  });

  it('is at the pointer for a control, and beside the control with no pointer', () => {
    const page = document.createElement('button');
    vi.spyOn(page, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 40, 30));
    expect(besideWhat(page, { x: 15, y: 25 })).toMatchObject({ rect: { x: 15 }, by: 'pointer' });
    expect(besideWhat(page)).toStrictEqual({
      rect: { x: 10, y: 20, w: 40, h: 30 },
      by: 'control',
      others: [],
    });
    vi.restoreAllMocks();
  });

  it('leaves its whole control in sight, below it and above it', () => {
    const page = document.createElement('button');
    const laid = vi.spyOn(page, 'getBoundingClientRect');
    laid.mockReturnValue(new DOMRect(300, 100, 200, 50));
    const shown = () => {
      const { rect, by: beside } = besideWhat(page, { x: 310, y: 104 });
      return placeTooltip(rect, size, room, beside, TOOLTIP_GAP);
    };
    expect(shown()).toMatchObject({ x: 310 + TOOLTIP_GAP, y: 150 + TOOLTIP_GAP });
    laid.mockReturnValue(new DOMRect(300, 545, 200, 50));
    const { rect } = besideWhat(page, { x: 310, y: 580 });
    expect(placeTooltip(rect, size, room, 'pointer', TOOLTIP_GAP).y).toBe(545 - TOOLTIP_GAP - 20);
    vi.restoreAllMocks();
  });

  it.each([
    ['below it', { x: 400, y: 280 }, { x: 400 + TOOLTIP_GAP, y: 300 + TOOLTIP_GAP }],
    ['above it', { x: 400, y: 105 }, { x: 400 + TOOLTIP_GAP, y: 100 - TOOLTIP_GAP - 20 }],
    ['right of it', { x: 495, y: 200 }, { x: 500 + TOOLTIP_GAP }],
    ['left of it', { x: 305, y: 200 }, { x: 300 - TOOLTIP_GAP - 100 }],
  ])('goes %s for a control as high as a card, where that is the nearest', (_way, pointer, to) => {
    const card = document.createElement('button');
    const laid = vi.spyOn(card, 'getBoundingClientRect');
    laid.mockReturnValue(new DOMRect(300, 100, 200, 200));
    const { rect, by: beside, others, around } = besideWhat(card, pointer);
    const place = placeTooltip(rect, size, room, beside, TOOLTIP_GAP, others, around);
    expect(place).toMatchObject(to);
    laid.mockRestore();
  });

  it('stays at the pointer on a high control that leaves no room around it', () => {
    const card = document.createElement('button');
    const laid = vi.spyOn(card, 'getBoundingClientRect');
    laid.mockReturnValue(new DOMRect(0, 0, room.w, room.h));
    const { rect, by: beside, around } = besideWhat(card, { x: 300, y: 100 });
    const place = placeTooltip(rect, size, room, beside, TOOLTIP_GAP, [], around);
    expect(place).toStrictEqual(at(300, 100));
    laid.mockReturnValue(new DOMRect(300, 100, 200, CLEARED_REM * BASE_REM));
    expect(besideWhat(card, { x: 310, y: 104 }).around).toBeUndefined();
    laid.mockRestore();
  });
});

const byId = (id: string) => document.querySelector<HTMLElement>(`#${id}`)!;

/** Boxes on every side of a control at 300 by 100, the one on its right as far as given. */
const around = (right: number) => [
  { x: 0, y: 134, w: room.w, h: 300 },
  { x: 0, y: 0, w: room.w, h: 98 },
  { x: 0, y: 98, w: 298, h: 36 },
  { x: 342, y: 98, w: right - 342, h: 36 },
];

describe("where the keyboard's tooltip goes among other controls", () => {
  const control = { x: 300, y: 100, w: 40, h: 30 };
  const place = (...others: Rect[]) =>
    placeTooltip(control, size, room, 'control', TOOLTIP_GAP, others);
  const below = { x: 200, y: 134, w: 300, h: 30 };
  const above = { x: 200, y: 66, w: 300, h: 30 };

  it('goes above a control with another below it, and beside one between two', () => {
    expect(place(below).y).toBe(100 - TOOLTIP_GAP - 20);
    expect(place(below, above)).toMatchObject({ x: 340 + TOOLTIP_GAP, y: 105 });
    const right = { x: 344, y: 100, w: 40, h: 30 };
    expect(place(below, above, right)).toMatchObject({ x: 300 - TOOLTIP_GAP - 100, y: 105 });
  });

  it('starts or ends level with its control, where that alone covers no other', () => {
    const left = { x: 200, y: 134, w: 95, h: 30 };
    expect(place(left, above)).toMatchObject({ x: 300, y: 130 + TOOLTIP_GAP });
    const right = { x: 345, y: 134, w: 95, h: 30 };
    expect(place(right, above)).toMatchObject({ x: 240, y: 130 + TOOLTIP_GAP });
  });

  it('goes past the controls around it to the nearest place that covers none', () => {
    const beside = [
      { x: 180, y: 90, w: 118, h: 60 },
      { x: 342, y: 90, w: 118, h: 60 },
    ];
    expect(place(below, above, ...beside)).toStrictEqual({ x: 270, y: 134 + 30, ...size });
  });

  it('stays beside its control where the nearest place that covers none is far off', () => {
    // Three heights of the control is as far as it goes.
    expect(place(...around(340 + 3 * 30))).toMatchObject({ x: 430, y: 105 });
    expect(place(...around(340 + 3 * 30 + 1))).toStrictEqual({
      x: 270,
      y: 130 + TOOLTIP_GAP,
      ...size,
    });
  });

  it('covers the fewest where the view has no place that covers none', () => {
    const left = { x: 0, y: 0, w: 345, h: room.h };
    const all = [
      left,
      { x: 345, y: 0, w: room.w - 345, h: room.h },
      { x: 0, y: 0, w: 299, h: 600 },
    ];
    expect(place(...all)).toMatchObject({ x: 345 + 1, y: 105 });
  });

  it('knows the controls that show in its dialog, or on the page, and none around or in it', () => {
    document.body.innerHTML =
      '<button id="page"></button><button id="hidden"></button>' +
      '<div role="alertdialog"><label><button id="own"><a href="#in"></a></button></label><input id="near" /></div>';
    for (const [id, box] of [
      ['page', new DOMRect(1, 2, 3, 4)],
      ['own', new DOMRect(10, 20, 30, 40)],
      ['near', new DOMRect(5, 6, 7, 8)],
    ] as const) {
      vi.spyOn(byId(id), 'getBoundingClientRect').mockReturnValue(box);
    }
    expect(besideWhat(byId('own')).others).toStrictEqual([{ x: 5, y: 6, w: 7, h: 8 }]);
    expect(besideWhat(byId('hidden')).others).toHaveLength(3);
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });
});

describe("where a list item's tooltip goes", () => {
  it("tries beside a menu's or a list's item first, and below any other control", () => {
    const page = document.createElement('div');
    page.innerHTML = '<div role="menu"><button>Logs</button></div><button>Add</button>';
    const logs = page.querySelector<HTMLElement>('[role=menu] button')!;
    const add = page.querySelector<HTMLElement>(':scope > button')!;
    expect([by(logs), firstSide(by(logs))]).toStrictEqual(['list', 'right']);
    expect([by(add), firstSide(by(add))]).toStrictEqual(['control', 'bottom']);
    expect(besideWhat(logs, { x: 5, y: 5 }).by).toBe('list');
  });

  it('sits right of the list, level with the item, covering no item', () => {
    expect(placeTooltip(row(100), size, room, 'list', TOOLTIP_GAP)).toStrictEqual({
      x: 300 + TOOLTIP_GAP,
      y: 202,
      ...size,
    });
  });

  it('sits left of a list at the right edge', () => {
    expect(placeTooltip(row(600), size, room, 'list', TOOLTIP_GAP).x).toBe(600 - TOOLTIP_GAP - 100);
  });

  it('goes below the row, or above it at the bottom, at a zoom too high for either side', () => {
    const zoomed = { w: 300, h: 300 };
    expect(placeTooltip(row(50, 100), size, zoomed, 'list', TOOLTIP_GAP)).toStrictEqual({
      x: 100,
      y: 124 + TOOLTIP_GAP,
      ...size,
    });
    expect(placeTooltip(row(50, 270), size, zoomed, 'list', TOOLTIP_GAP).y).toBe(
      270 - TOOLTIP_GAP - 20,
    );
  });

  it('stays in the view when no side has room', () => {
    const wide = { w: 290, h: 280 };
    expect(
      placeTooltip({ x: 0, y: 0, w: 300, h: 300 }, wide, { w: 300, h: 300 }, 'list', TOOLTIP_GAP),
    ).toEqual({
      x: 0,
      y: 10,
      ...wide,
    });
  });
});

/** A menu 200 wide at `menu`, whose first item's submenu, 150 wide, is open at `submenu`. */
function opened(menu: number, submenu: number) {
  const page = document.createElement('div');
  page.innerHTML =
    '<div role="menu"><button role="menuitem" aria-haspopup="menu" aria-expanded="true" aria-controls="sub">Move to</button></div>' +
    '<div role="menu" id="sub"></div>';
  document.body.replaceChildren(page);
  const [list, sub] = page.querySelectorAll('[role=menu]');
  const item = page.querySelector('button')!;
  const boxes = [
    [list, new DOMRect(menu, 100, 200, 90)],
    [sub, new DOMRect(submenu, 100, 150, 90)],
    [item, new DOMRect(menu, 104, 200, 24)],
  ] as const;
  for (const [element, box] of boxes) {
    vi.spyOn(element!, 'getBoundingClientRect').mockReturnValue(box);
  }
  return item;
}
function tooltipOf(item: HTMLElement) {
  const beside = besideWhat(item, { x: 5, y: 5 });
  return placeTooltip(beside.rect, size, room, beside.by, TOOLTIP_GAP);
}

describe('where the tooltip of an item that opens a submenu goes', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('sits left of the menu while the submenu is on the right', () => {
    expect(tooltipOf(opened(300, 498))).toStrictEqual({
      x: 300 - TOOLTIP_GAP - 100,
      y: 106,
      ...size,
    });
    expect(firstSide('submenu')).toBe('left');
  });

  it("sits right of the menu while the submenu is on the left, near the window's edge", () => {
    expect(tooltipOf(opened(480, 332)).x).toBe(680 + TOOLTIP_GAP);
  });

  it('goes past the submenu where the other side has no room', () => {
    expect(tooltipOf(opened(20, 218)).x).toBe(368 + TOOLTIP_GAP);
    expect(tooltipOf(opened(580, 432)).x).toBe(432 - TOOLTIP_GAP - 100);
  });

  it("goes where any item's does while the submenu is closed", () => {
    const item = opened(300, 498);
    item.setAttribute('aria-expanded', 'false');
    expect(besideWhat(item).by).toBe('list');
    item.setAttribute('aria-expanded', 'true');
    document.querySelector('#sub')!.remove();
    expect(besideWhat(item).by).toBe('list');
  });
});

/**
 * Menus 150 wide, one opened from the other, at each of `lefts`. The item is in the one before the
 * last, whose submenu is the last, or in the last where its submenu is closed.
 */
function nested(lefts: readonly number[], open: boolean) {
  const page = document.createElement('div');
  page.innerHTML = lefts
    .map(
      (_left, depth) =>
        `<div role="menu" id="menu${depth}" aria-labelledby="item${depth - 1}"><button role="menuitem" id="item${depth}" aria-haspopup="menu" aria-expanded="${depth < lefts.length - 1}" aria-controls="menu${depth + 1}">Move to</button></div>`,
    )
    .join('');
  document.body.replaceChildren(page);
  for (const [depth, left] of lefts.entries()) {
    const box = new DOMRect(left, 100, 150, 90);
    vi.spyOn(page.querySelector(`#menu${depth}`)!, 'getBoundingClientRect').mockReturnValue(box);
    const own = new DOMRect(left, 104, 150, 24);
    vi.spyOn(page.querySelector(`#item${depth}`)!, 'getBoundingClientRect').mockReturnValue(own);
  }
  return page.querySelector<HTMLElement>(`#item${lefts.length - (open ? 2 : 1)}`)!;
}

describe('where the tooltip of an item in a submenu goes', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('covers none of three menus that open to the right', () => {
    const lefts = [200, 350, 500];
    expect(tooltipOf(nested(lefts, true)).x).toBe(200 - TOOLTIP_GAP - size.w);
    expect(tooltipOf(nested(lefts, false)).x).toBe(650 + TOOLTIP_GAP);
  });

  it('covers none of three menus that open to the left', () => {
    const lefts = [500, 350, 200];
    expect(tooltipOf(nested(lefts, true)).x).toBe(650 + TOOLTIP_GAP);
    expect(tooltipOf(nested(lefts, false)).x).toBe(200 - TOOLTIP_GAP - size.w);
  });

  it('goes past every menu where the first side has no room, and below the item where none has', () => {
    expect(tooltipOf(nested([20, 170, 320], true)).x).toBe(470 + TOOLTIP_GAP);
    expect(tooltipOf(nested([50, 270, 600], true)).y).toBe(128 + TOOLTIP_GAP);
  });
});

describe('which items open a submenu', () => {
  it.each([
    ['menu', true],
    ['true', true],
    ['dialog', false],
    ['false', false],
  ])('takes aria-haspopup="%s" as %s', (popup, opens) => {
    const page = document.createElement('div');
    page.innerHTML = `<div role="menu"><button role="menuitem" aria-haspopup="${popup}">Move to</button></div>`;
    const item = page.querySelector('button')!;
    expect(submenuItem(item)).toBe(opens ? item : null);
  });
});

describe('the tooltip bubble', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, size.w, size.h),
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('draws its text below the control, sized with the text, and says where it went', async () => {
    const bubble = await mountSuspended(MagiciansTooltipBubble, {
      props: {
        text: 'Opens the Library',
        rect: { x: 300, y: 100, w: 40, h: 30 },
        by: 'control',
        room,
        id: 'tip',
      },
    });
    await flushPromises();
    const text = bubble.get<HTMLElement>('[data-testid=tooltip]');
    expect(text.text()).toBe('Opens the Library');
    expect(text.attributes('id')).toBe('tip');
    expect(text.element.style.fontSize).toBe('calc(1rem * 0.8125)');
    const placed = { x: 270, y: 130 + TOOLTIP_GAP, ...size };
    expect(bubble.emitted('placed')).toStrictEqual([[placed]]);
    const drawn = text.element.parentElement!;
    expect(drawn.style.left).toBe('270px');
    expect(drawn.style.top).toBe(`${placed.y}px`);
    expect(drawn.style.visibility).toBe('');
  });

  it('is edged and raised off the page, as the menus are, and leaves the pointer alone', async () => {
    const bubble = await mountSuspended(MagiciansTooltipBubble, {
      props: {
        text: 'Opens the Library',
        rect: { x: 300, y: 100, w: 40, h: 30 },
        by: 'control',
        room,
      },
    });
    await flushPromises();
    const text = bubble.get('[data-testid=tooltip]');
    const drawn = text.element.parentElement!;
    expect([...drawn.classList]).toEqual(
      expect.arrayContaining([
        'bg-default',
        'ring',
        'ring-default',
        'shadow-lg',
        'pointer-events-none',
      ]),
    );
    expect(text.classes()).not.toContain('pointer-events-auto');
  });

  it.each([
    ['below', { x: 300, y: 100, w: 40, h: 30 }, 'bottom'],
    ['above', { x: 300, y: 560, w: 40, h: 30 }, 'top'],
    ['right of', { x: 300, y: 10, w: 40, h: 580 }, 'right'],
    ['left of', { x: 720, y: 10, w: 40, h: 580 }, 'left'],
  ] as const)('says that it sits %s its control', async (_, rect, side) => {
    const bubble = await mountSuspended(MagiciansTooltipBubble, {
      props: { text: 'Does a thing', rect, by: 'control', room },
    });
    await flushPromises();
    const text = bubble.get<HTMLElement>('[data-testid=tooltip]');
    expect(text.element.parentElement!.dataset.side).toBe(side);
    expect(text.element.style.getPropertyValue('--tooltip-gap')).toBe(
      `${TOOLTIP_GAP / BASE_REM}rem`,
    );
  });

  it('wraps its text at 24 of its letters, or short of the edges of a narrower room', async () => {
    const bubble = await mountSuspended(MagiciansTooltipBubble, {
      props: { text: 'Opens the Library', rect: { x: 10, y: 10, w: 40, h: 30 }, by: 'control' },
    });
    await flushPromises();
    const text = () => bubble.get<HTMLElement>('[data-testid=tooltip]').element;
    const page = `calc(${window.innerWidth}px - 2 * var(--tooltip-gap))`;
    expect(text().style.maxWidth).toBe(`min(24em, ${page})`);
    await bubble.setProps({ room: { w: 200, h: 600 } });
    expect(text().style.maxWidth).toBe('min(24em, calc(200px - 2 * var(--tooltip-gap)))');
  });

  it("keeps its gap by the page's text size", async () => {
    document.documentElement.style.fontSize = '24px';
    const bubble = await mountSuspended(MagiciansTooltipBubble, {
      props: { text: 'One', rect: { x: 300, y: 100, w: 40, h: 30 }, by: 'control', room },
    });
    await flushPromises();
    document.documentElement.style.fontSize = '';
    expect(bubble.emitted('placed')).toStrictEqual([
      [{ x: 270, y: 130 + tooltipGap(24), ...size }],
    ]);
  });

  it('places itself again for new text, in the page when given no room', async () => {
    const bubble = await mountSuspended(MagiciansTooltipBubble, {
      props: {
        text: 'One',
        rect: { x: 0, y: window.innerHeight - 30, w: 40, h: 30 },
        by: 'control',
      },
    });
    await flushPromises();
    await bubble.setProps({ text: 'Two' });
    await flushPromises();
    const above = window.innerHeight - 30 - TOOLTIP_GAP - size.h;
    expect(bubble.emitted('placed')?.map(([box]) => box)).toStrictEqual([
      { x: 0, y: above, ...size },
      { x: 0, y: above, ...size },
    ]);
  });

  it('draws at the cursor for the pointer, and flips at the edge of its room', async () => {
    const bubble = await mountSuspended(MagiciansTooltipBubble, {
      props: {
        text: 'Collapse The Library',
        rect: cursorAt({ x: 40, y: 50 }),
        by: 'pointer',
        room,
      },
    });
    await flushPromises();
    await bubble.setProps({ rect: cursorAt({ x: 780, y: 590 }) });
    await flushPromises();
    expect(bubble.emitted('placed')?.map(([box]) => box)).toStrictEqual([
      { x: 40 + TOOLTIP_GAP, y: 50 + CURSOR_HEIGHT + TOOLTIP_GAP, ...size },
      { x: 780 - TOOLTIP_GAP - size.w, y: 590 - TOOLTIP_GAP - size.h, ...size },
    ]);
  });
});
