import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MagiciansTooltipBubble from './MagiciansTooltipBubble.vue';
import {
  besideWhat,
  CURSOR_HEIGHT,
  cursorAt,
  firstSide,
  placeTooltip,
  submenuItem,
  tooltipGap,
} from './place.ts';
import type { TooltipBy } from './tooltip-by.ts';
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
    expect(besideWhat(page, { x: 15, y: 25 })).toStrictEqual({
      rect: cursorAt({ x: 15, y: 25 }),
      by: 'pointer',
    });
    expect(besideWhat(page)).toStrictEqual({ rect: { x: 10, y: 20, w: 40, h: 30 }, by: 'control' });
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
    // One drawn in a window of its own, which the pointer never reaches, never takes it.
    expect(text.classes()).not.toContain('pointer-events-auto');
    expect(text.classes().some((name) => name.startsWith('before:'))).toBe(false);
  });

  it.each([
    ['below', { x: 300, y: 100, w: 40, h: 30 }, 'bottom', 'before:bottom-full'],
    ['above', { x: 300, y: 560, w: 40, h: 30 }, 'top', 'before:top-full'],
    ['right of', { x: 300, y: 10, w: 40, h: 580 }, 'right', 'before:right-full'],
    ['left of', { x: 720, y: 10, w: 40, h: 580 }, 'left', 'before:left-full'],
  ] as const)(
    'holds the pointer when it sits %s its control, across the gap between them',
    async (_, rect, side, bridge) => {
      const bubble = await mountSuspended(MagiciansTooltipBubble, {
        props: { text: 'Does a thing', rect, by: 'control', room, holds: true },
      });
      await flushPromises();
      const text = bubble.get<HTMLElement>('[data-testid=tooltip]');
      expect(text.element.parentElement!.dataset.side).toBe(side);
      expect(text.classes()).toEqual(
        expect.arrayContaining(['pointer-events-auto', 'relative', 'before:absolute', bridge]),
      );
      expect(text.element.style.getPropertyValue('--tooltip-gap')).toBe(
        `${TOOLTIP_GAP / BASE_REM}rem`,
      );
    },
  );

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
