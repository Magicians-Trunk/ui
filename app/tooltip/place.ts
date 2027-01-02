import { isElement } from '../windowing/follow-press.ts';
import type { Rect } from '../windowing/layout.ts';
import type { TooltipBy } from './tooltip-by.ts';
import { remIn } from '../theme/rem.ts';

/** What holds a tooltip: a control with a `title`, or one whose `title` the page holds now. */
const TOLD = '[title], [data-held-title]';

/** A control's tooltip text, wherever the page keeps it while the tooltip shows. */
export const toldOf = (element: HTMLElement) => element.dataset.heldTitle ?? element.title;

/** A tooltip's text, where the page keeps it, and the control it sits beside. */
export interface Tooltip {
  told: HTMLElement;
  anchor: HTMLElement;
}

/** What can take a tooltip from what it shows or what names it. */
const CONTROL = 'button, a[href], input, select, [role]';

/** A titled element at or in an element. */
function toldIn(place: HTMLElement | null | undefined) {
  const told = place?.matches(TOLD) ? place : place?.querySelector<HTMLElement>(TOLD);
  return told && toldOf(told) ? told : undefined;
}

/** A control's own titled element: itself or what it shows, never another control inside it. */
function ownToldIn(control: HTMLElement) {
  const told = toldIn(control);
  return told?.closest(CONTROL) === control ? told : undefined;
}

/**
 * The tooltip at or around an element: the `title` of the element or of what holds it, or of the
 * control a label names. A control that takes only the look it gets, such as a tab or a
 * radio, keeps its tooltip on what it shows or on its label, and the tooltip sits beside the
 * control. What holds other controls, such as a dialog or a group, has none of theirs.
 */
export function tooltipAt(at: EventTarget | null): Tooltip | undefined {
  if (!isElement(at)) {
    return undefined;
  }
  const told = toldIn(at.closest<HTMLElement>(TOLD));
  if (told) {
    return { told, anchor: told.closest<HTMLElement>('[role=tab]') ?? told };
  }
  const label = at.closest('label');
  const named = label?.htmlFor
    ? document.getElementById(label.htmlFor)
    : label?.querySelector<HTMLElement>(CONTROL);
  const control = named ?? at.closest<HTMLElement>(CONTROL);
  if (!control) {
    return undefined;
  }
  const itsLabel = control.id
    ? document.querySelector<HTMLElement>(`label[for="${CSS.escape(control.id)}"]`)
    : undefined;
  const shown = ownToldIn(control) ?? toldIn(itsLabel) ?? toldIn(label);
  return shown && { told: shown, anchor: control };
}

/** The gap between a tooltip and its control, in rem. */
export const TOOLTIP_GAP_REM = 0.375;
/** The gap between a tooltip and its control, in pixels, at `rem` pixels to the rem. */
export const tooltipGap = (rem: number) => TOOLTIP_GAP_REM * rem;

/** A side of what a tooltip sits beside. */
export type Side = 'bottom' | 'top' | 'right' | 'left';

/** A width and a height. */
export interface Size {
  w: number;
  h: number;
}

/** What lists its items one over another, so that a tooltip below one would cover the next. */
const LIST = '[role=menu], [role=listbox]';

/** A menu's item that opens a submenu: one whose popup is a menu, which `true` says too. */
const SUBMENU_ITEM = '[role=menu] [role=menuitem]:is([aria-haspopup=menu], [aria-haspopup=true])';

/** The menu's item at or around an element that opens a submenu, if it is in one. */
export const submenuItem = (at: Element) => at.closest(SUBMENU_ITEM);

/** The box of the submenu that a menu's item has open, if it has. */
function openSubmenu(anchor: HTMLElement) {
  const item = submenuItem(anchor);
  return item?.getAttribute('aria-expanded') === 'true'
    ? document.getElementById(item.getAttribute('aria-controls')!)?.getBoundingClientRect()
    : undefined;
}

/** The boxes of the menus that a submenu opened from, the nearest first, by the item it is named by. */
function menusBefore(list: Element): DOMRect[] {
  const from = document.getElementById(list.getAttribute('aria-labelledby') ?? '');
  const menu = from && submenuItem(from)?.closest(LIST);
  return menu ? [menu.getBoundingClientRect(), ...menusBefore(menu)] : [];
}

/** What the pointer can rest on and keep a control's tooltip: the list its item is in, or it. */
export const heldIn = (anchor: HTMLElement) => anchor.closest<HTMLElement>(LIST) ?? anchor;

/** Whether a control that the keyboard reached no longer shows, so that its tooltip has no place. */
export const lostPlace = (anchor: HTMLElement, underPointer: boolean) =>
  !underPointer && !anchor.checkVisibility();

/** A point in the page, as the pointer's `clientX` and `clientY` give it. */
export interface Point {
  x: number;
  y: number;
}

/**
 * How far the cursor's arrow reaches below its hot spot, the point the pointer is at. A tooltip at
 * the pointer starts below the arrow, as the system's own help tags do, and covers neither.
 */
export const CURSOR_HEIGHT = 18;

/** What a tooltip sits beside, and the box it keeps clear of there. */
export interface Beside {
  rect: Rect;
  by: TooltipBy;
  /** The other controls around a control, which it covers only where the view has no clear place. */
  others?: Rect[];
  /** A high control that the pointer is on, which the tooltip goes outside of, the nearest way out. */
  around?: Rect;
}

/**
 * The cursor's box at `pointer`: its hot spot and the arrow below it, no wider than the point, so
 * that a tooltip below it starts under the arrow and one above it ends above the hot spot.
 */
export const cursorAt = (pointer: Point): Rect => ({ ...pointer, w: 0, h: CURSOR_HEIGHT });

/** The tallest control that the pointer's tooltip keeps clear of by going below or above it, in rem. */
export const CLEARED_REM = 4;

/**
 * The cursor's box, made as high as the control that it is on, so that a tooltip below or above it
 * leaves the whole control in sight. A control higher than `CLEARED_REM`, such as a card, is what the
 * tooltip goes `around`, since its sides can be nearer than its ends.
 */
function cursorOn(
  { x, y, width, height }: DOMRect,
  pointer: Point,
  rem: number,
): Pick<Beside, 'rect' | 'around'> {
  const cursor = cursorAt(pointer);
  if (pointer.y < y || pointer.y > y + height) {
    return { rect: cursor };
  }
  if (height > CLEARED_REM * rem) {
    return { rect: cursor, around: { x, y, w: width, h: height } };
  }
  return { rect: { ...cursor, y, h: Math.max(pointer.y + CURSOR_HEIGHT, y + height) - y } };
}

/** What a person works with, apart from the text of a document. */
const WORKED = 'button, a[href], input, select, textarea, summary, [role=tab], [role=treeitem]';

/** The boxes of the other controls that show in the control's dialog, or on the page. */
function othersAround(anchor: HTMLElement): Rect[] {
  const place = anchor.closest('[role=dialog], [role=alertdialog]') ?? anchor.ownerDocument;
  return [...place.querySelectorAll(WORKED)]
    .filter((each) => !each.contains(anchor) && !anchor.contains(each))
    .map((each) => each.getBoundingClientRect())
    .filter(({ width, height }) => width > 0 && height > 0)
    .map(({ x, y, width, height }) => ({ x, y, w: width, h: height }));
}

/**
 * What a control's tooltip sits beside. An item of a menu or a list has it beside the item's row
 * across the whole list, so that it goes to the list's side and covers no item. The row runs across
 * the item's open submenu too, and across each menu that the item's own opened from, so the tooltip
 * covers none of them. It tries first the side away from the menu next to the item's. Any other
 * control has it at the `pointer` that rested on it, where the pointer was as the tooltip showed, and
 * clear of the control. With no pointer, as for the keyboard, it sits beside the control, and clear of
 * the other controls around it.
 */
export function besideWhat(anchor: HTMLElement, pointer?: Point): Beside {
  const own = anchor.getBoundingClientRect();
  const { x, y, width, height } = own;
  const list = anchor.closest(LIST);
  if (list) {
    const whole = list.getBoundingClientRect();
    const submenu = openSubmenu(anchor);
    const others = [...(submenu ? [submenu] : []), ...menusBefore(list)];
    const left = Math.min(whole.left, ...others.map((menu) => menu.left));
    const right = Math.max(whole.right, ...others.map((menu) => menu.right));
    const by = others[0] && others[0].left > whole.left ? 'submenu' : 'list';
    return { rect: { x: left, y, w: right - left, h: height }, by };
  }
  if (pointer) {
    return { ...cursorOn(own, pointer, remIn(anchor.ownerDocument)), by: 'pointer' };
  }
  return { rect: { x, y, w: width, h: height }, by: 'control', others: othersAround(anchor) };
}

/** Where a tooltip of `size` starts on `side` of `control`, before it moves into the view. */
function edgeOn(side: Side, control: Rect, size: Size, gap: number) {
  if (side === 'bottom') {
    return control.y + control.h + gap;
  }
  if (side === 'top') {
    return control.y - gap - size.h;
  }
  if (side === 'right') {
    return control.x + control.w + gap;
  }
  return control.x - gap - size.w;
}

/** Whether a tooltip of `size` fits in `room` on `side` of `control`. */
function fits(side: Side, control: Rect, size: Size, room: Size, gap: number) {
  const at = edgeOn(side, control, size, gap);
  if (side === 'bottom') {
    return at + size.h <= room.h;
  }
  if (side === 'right') {
    return at + size.w <= room.w;
  }
  return at >= 0;
}

/**
 * The sides that a tooltip tries, in order. It goes below a control, or above it near the bottom edge,
 * and else beside it. For an item in a list it tries beside first, so that it covers no other item
 * while there is room beside the list. With the next menu on the right, it tries left first. Where no
 * side has room, it goes left.
 */
const SIDES: Record<TooltipBy, readonly Side[]> = {
  pointer: ['bottom', 'top'],
  control: ['bottom', 'top', 'right', 'left'],
  list: ['right', 'left', 'bottom', 'top'],
  submenu: ['left', 'right', 'bottom', 'top'],
};

/**
 * The side a tooltip tries first: beside the list for an item in one, on the side away from the
 * menu next to the item's where there is one, else below.
 */
export const firstSide = (by: TooltipBy): Side => SIDES[by][0]!;

const within = (start: number, size: number, room: number) =>
  Math.max(0, Math.min(start, room - size));

/**
 * Where a tooltip of `size` goes at the cursor's box: below the arrow and right of the hot spot.
 * Where there is no room below it goes above the hot spot, and where there is none to the right it
 * goes left of it. It always stays in the view, and never covers the hot spot while there is room
 * around it.
 */
function atCursor(cursor: Rect, size: Size, room: Size, gap: number): Rect {
  const right = cursor.x + gap;
  const below = cursor.y + cursor.h + gap;
  const x = right + size.w <= room.w ? right : cursor.x - gap - size.w;
  const y = below + size.h <= room.h ? below : cursor.y - gap - size.h;
  return { x: within(x, size.w, room.w), y: within(y, size.h, room.h), ...size };
}

/**
 * Where a tooltip of `size` goes at the cursor, outside the high control `around` it: past the edge
 * of the control that is the nearest to the cursor, of those with room. A control with no room around
 * it, as one that fills the view, leaves the tooltip at the cursor.
 */
function outside(cursor: Rect, around: Rect, size: Size, room: Size, gap: number): Rect {
  const at = atCursor(cursor, size, room, gap);
  const ways: Rect[] = (['bottom', 'top', 'right', 'left'] as const)
    .filter((side) => fits(side, around, size, room, gap))
    .map((side) => {
      const edge = edgeOn(side, around, size, gap);
      return side === 'bottom' || side === 'top' ? { ...at, y: edge } : { ...at, x: edge };
    });
  return ways.toSorted((one, other) => farFrom(cursor, one) - farFrom(cursor, other))[0] ?? at;
}

/** Whether two boxes have any part of the page in common. */
const meet = (one: Rect, other: Rect) =>
  one.x < other.x + other.w &&
  other.x < one.x + one.w &&
  one.y < other.y + other.h &&
  other.y < one.y + one.h;

/** Where a tooltip lines up with a side of its control: at the middle, at the start and at the end. */
const ALONG = [0.5, 0, 1] as const;

/**
 * The places of a tooltip on a side of a control, in the view: centred on the control, then from its
 * start, then up to its end.
 */
function placesOn(side: Side, control: Rect, size: Size, room: Size, gap: number): Rect[] {
  const at = edgeOn(side, control, size, gap);
  return ALONG.map((share) =>
    side === 'bottom' || side === 'top'
      ? { x: within(control.x + (control.w - size.w) * share, size.w, room.w), y: at, ...size }
      : {
          x: within(at, size.w, room.w),
          y: within(control.y + (control.h - size.h) * share, size.h, room.h),
          ...size,
        },
  );
}

/** How far apart two boxes are on one axis, by the start and the length of each. */
const apart = (one: number, length: number, other: number, otherLength: number) =>
  Math.max(other - one - length, one - other - otherLength, 0);

/** How far a place is from what the tooltip sits beside. */
const farFrom = (rect: Rect, place: Rect) =>
  Math.hypot(apart(rect.x, rect.w, place.x, place.w), apart(rect.y, rect.h, place.y, place.h));

/**
 * Where a tooltip can start on one axis: lined up at `own`, or at one of `sides`, with all of its
 * `length` in the view, which is `most` long.
 */
const starts = (own: number, sides: number[], length: number, most: number) =>
  [...new Set([within(own, length, most), ...sides])].filter(
    (start) => start >= 0 && start + length <= most,
  );

/**
 * The place in the view that is the nearest to `rect` and meets none of `kept`, or none where the
 * view has no such place. Each place lines up with `rect`, or touches a side of one of `kept`.
 */
function nearestClear(rect: Rect, size: Size, room: Size, kept: readonly Rect[]): Rect | undefined {
  const rows = starts(
    rect.y + (rect.h - size.h) / 2,
    kept.flatMap(({ y, h }) => [y + h, y - size.h]),
    size.h,
    room.h,
  );
  const clear = rows.flatMap((y) => {
    const inRow = kept.filter((each) => each.y < y + size.h && y < each.y + each.h);
    return starts(
      rect.x + (rect.w - size.w) / 2,
      inRow.flatMap(({ x, w }) => [x + w, x - size.w]),
      size.w,
      room.w,
    )
      .map((x): Rect => ({ x, y, ...size }))
      .filter((place) => !inRow.some((each) => meet(place, each)));
  });
  return clear.toSorted((one, other) => farFrom(rect, one) - farFrom(rect, other))[0];
}

/**
 * How far from its control a tooltip goes for a place that covers no other control, in heights of the
 * control. Further off, nothing says whose tooltip it is.
 */
const NEAR = 3;

/** A box with `gap` pixels more on each side. */
const widened = ({ x, y, w, h }: Rect, gap: number): Rect => ({
  x: x - gap,
  y: y - gap,
  w: w + 2 * gap,
  h: h + 2 * gap,
});

/**
 * Where a tooltip of `size` goes beside what it sits `by`, at `rect`, in a view of `room`. It
 * stays in the view. For the pointer it goes at the cursor's box, or outside the high control
 * `around` it, and else on a side of
 * `SIDES`. Beside a control it never covers the control while there is room around it.
 * So the pointer that rests there stays on the control. `gap` pixels stay between the two
 * (`tooltipGap`). Of the places that fit, it takes the first that covers none of the `others`. Where
 * each covers one, it takes the nearest place in the view that covers none. A view with no such place
 * near the control leaves it beside the control, where it covers the fewest.
 */
export function placeTooltip(
  rect: Rect,
  size: Size,
  room: Size,
  by: TooltipBy,
  gap: number,
  others: readonly Rect[] = [],
  around?: Rect,
): Rect {
  const covers = (place: Rect) => others.filter((other) => meet(place, other)).length;
  if (by === 'pointer') {
    return around ? outside(rect, around, size, room, gap) : atCursor(rect, size, room, gap);
  }
  const sides = SIDES[by].filter((side) => fits(side, rect, size, room, gap));
  const places = (sides.length > 0 ? sides : (['left'] as const)).flatMap((side) =>
    placesOn(side, rect, size, room, gap),
  );
  const place = places.toSorted((one, other) => covers(one) - covers(other))[0]!;
  if (covers(place) === 0) {
    return place;
  }
  const clear = nearestClear(rect, size, room, [widened(rect, gap), ...others]);
  return clear && farFrom(rect, clear) <= NEAR * rect.h ? clear : place;
}
