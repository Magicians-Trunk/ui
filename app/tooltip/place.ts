import { isElement } from '../windowing/follow-press.ts';
import type { Rect } from '../windowing/layout.ts';
import type { TooltipBy } from './tooltip-by.ts';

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
}

/**
 * The cursor's box at `pointer`: its hot spot and the arrow below it, no wider than the point, so
 * that a tooltip below it starts under the arrow and one above it ends above the hot spot.
 */
export const cursorAt = (pointer: Point): Rect => ({ ...pointer, w: 0, h: CURSOR_HEIGHT });

/**
 * What a control's tooltip sits beside. An item of a menu or a list has it beside the item's row
 * across the whole list, so that it goes to the list's side and covers no item. The row runs across
 * the item's open submenu too, and across each menu that the item's own opened from, so the tooltip
 * covers none of them. It tries first the side away from the menu next to the item's. Any other
 * control has it at the `pointer` that rested on it, where the pointer was as the tooltip showed. With no
 * pointer, as for the keyboard, it sits beside the control.
 */
export function besideWhat(anchor: HTMLElement, pointer?: Point): Beside {
  const { x, y, width, height } = anchor.getBoundingClientRect();
  const list = anchor.closest(LIST);
  if (list) {
    const own = list.getBoundingClientRect();
    const submenu = openSubmenu(anchor);
    const others = [...(submenu ? [submenu] : []), ...menusBefore(list)];
    const left = Math.min(own.left, ...others.map((menu) => menu.left));
    const right = Math.max(own.right, ...others.map((menu) => menu.right));
    const by = others[0] && others[0].left > own.left ? 'submenu' : 'list';
    return { rect: { x: left, y, w: right - left, h: height }, by };
  }
  if (pointer) {
    return { rect: cursorAt(pointer), by: 'pointer' };
  }
  return { rect: { x, y, w: width, h: height }, by: 'control' };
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

/** The sides that a tooltip tries, in order. Where none has room, it goes left. */
const SIDES: Record<TooltipBy, readonly Side[]> = {
  pointer: ['bottom', 'top'],
  control: ['bottom', 'top', 'right'],
  list: ['right', 'left', 'bottom', 'top'],
  submenu: ['left', 'right', 'bottom', 'top'],
};

/**
 * The side a tooltip tries first: beside the list for an item in one, on the side away from the
 * menu next to the item's where there is one, else below.
 */
export const firstSide = (by: TooltipBy): Side => SIDES[by][0]!;

/**
 * The side of `control` that a tooltip of `size` goes on, in a view of `room`. It goes below it,
 * or above it near the bottom edge. When neither fits it goes beside it: right where it fits, and
 * else left. For an item in a list it tries beside first, right then left, and then below and
 * above, so that it covers no other item while there is room beside the list. With the next menu on
 * the right, it tries left first.
 */
function sideFor(control: Rect, size: Size, room: Size, by: TooltipBy, gap: number): Side {
  return SIDES[by].find((side) => fits(side, control, size, room, gap)) ?? 'left';
}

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
 * Where a tooltip of `size` goes beside what it sits `by`, at `rect`, in a view of `room`. It
 * stays in the view. For the pointer it goes at the cursor's box, and else on the side that
 * `sideFor` gives. Beside a control it never covers the control while there is room around it.
 * So the pointer that rests there stays on the control. `gap` pixels stay between the two
 * (`tooltipGap`).
 */
export function placeTooltip(rect: Rect, size: Size, room: Size, by: TooltipBy, gap: number): Rect {
  if (by === 'pointer') {
    return atCursor(rect, size, room, gap);
  }
  const side = sideFor(rect, size, room, by, gap);
  const at = edgeOn(side, rect, size, gap);
  if (side === 'bottom' || side === 'top') {
    return { x: within(rect.x + (rect.w - size.w) / 2, size.w, room.w), y: at, ...size };
  }
  const y = within(rect.y + (rect.h - size.h) / 2, size.h, room.h);
  return { x: within(at, size.w, room.w), y, ...size };
}
