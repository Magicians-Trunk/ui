/**
 * The one way a press on a tab, or on the empty part of a tab bar, is followed: GrimSpec's window,
 * the Trunk's frame and a tab bar's own reorder all go through it. What the person pressed captures
 * the pointer, so the drag follows it wherever it goes. A press that moves less than `carryAfter`
 * is a click. Past it, the press carries what it pressed until it ends.
 *
 * Every way a press can end ends it, once: a release, a cancelled pointer, a lost capture, a window
 * that loses the focus, a page that hides, and Escape. Each removes every listener the press added.
 * While it carries, the page is marked `data-carrying`, which turns off every hover and tooltip
 * under the pointer, and the press selects no text. The mark stays until the pointer next moves or presses, so
 * the control under a release shows no tooltip until the person moves on.
 */
import { onMac } from '../platform/on-mac.ts';
import { remIn } from '../theme/rem.ts';
import { metrics } from './sizes.ts';

/** A point in the page, in the pointer's pixels, and where it is on the screen. */
export interface Point {
  x: number;
  y: number;
  screenX: number;
  screenY: number;
  /** Whether the person holds the key that has a drop copy: Option on a Mac, Control elsewhere. */
  copies?: true;
}

/** What follows a press, as it goes. */
export interface PressHandlers {
  /** The press moved past a click's reach: it carries from here. */
  start: (at: Point) => void;
  /** Each move after that. */
  move: (at: Point) => void;
  /** A release while it carries. */
  drop: (at: Point) => void;
  /** Anything else that ends a carry: nothing lands. */
  cancel: () => void;
  /** A release that never carried. */
  click?: () => void;
}

/** The mark the page has while a press carries, and the element that holds the press. */
export const CARRYING = 'carrying';
const HOLDER = 'data-carry-holder';

const noSelecting = (event: Event) => event.preventDefault();

/** Whether the key that has a drop copy is down. */
const copying = (e: PointerEvent | KeyboardEvent) => (onMac() ? e.altKey : e.ctrlKey);

/** The same point, with the key that has a drop copy down or not. */
function withCopies({ x, y, screenX, screenY }: Point, down: boolean): Point {
  return { x, y, screenX, screenY, ...(down && { copies: true }) };
}

/** Where a pointer event is, in the page and on the screen. */
const point = (e: PointerEvent): Point => ({
  x: e.clientX,
  y: e.clientY,
  screenX: e.screenX,
  screenY: e.screenY,
  ...(copying(e) && { copies: true }),
});

/** Takes the page's mark away once the pointer moves on from where the carry ended, or presses again. */
function unmarkOnNextMove(page: Window) {
  const unmark = () => {
    delete page.document.documentElement.dataset[CARRYING];
    page.removeEventListener('pointermove', unmark, true);
    page.removeEventListener('pointerdown', unmark, true);
  };
  page.addEventListener('pointermove', unmark, true);
  page.addEventListener('pointerdown', unmark, true);
}

/**
 * Whether a press's target is an element, in whichever window of the app's it is. The page that
 * opens a window of its own draws in it with elements it makes, of that page's kinds, so
 * `instanceof` of the window's own kinds misses them.
 */
export const isElement = (target: EventTarget | null): target is HTMLElement =>
  target !== null && 'setPointerCapture' in target;

/** Whether an event is of a key, in whichever window of the app's the person pressed it. */
export const isKey = (event: Event): event is KeyboardEvent => event.type === 'keydown';

/**
 * Follows a press of the main button on `event.currentTarget`, in whichever window of the app's it
 * is. Nothing follows any other button, or a press with no element to capture the pointer.
 */
export function followPress(event: PointerEvent, handlers: PressHandlers): void {
  const pressed = event.currentTarget;
  if (event.button !== 0 || !isElement(pressed) || !pressed.ownerDocument.defaultView) {
    return;
  }
  const held = pressed;
  const page: Window = pressed.ownerDocument.defaultView;
  const { document } = page;
  held.setPointerCapture(event.pointerId);
  const from = { x: event.clientX, y: event.clientY };
  const reach = metrics.carryAfter * remIn(document);
  let carrying = false;
  /** Where the carry is now, for a key that changes what a drop does. */
  let last: Point;

  function moved(e: PointerEvent) {
    const at = point(e);
    if (!carrying && Math.hypot(at.x - from.x, at.y - from.y) < reach) {
      return;
    }
    last = at;
    if (!carrying) {
      carrying = true;
      document.documentElement.dataset[CARRYING] = '';
      held.setAttribute(HOLDER, '');
      handlers.start(at);
      return;
    }
    handlers.move(at);
  }
  /** Ends the press. It removes every listener first, so nothing ends it twice. */
  function end(how: 'drop' | 'cancel', at?: Point) {
    stop();
    held.removeAttribute(HOLDER);
    if (!carrying) {
      if (how === 'drop') {
        handlers.click?.();
      }
      return;
    }
    unmarkOnNextMove(page);
    if (how === 'drop' && at) {
      handlers.drop(at);
    } else {
      handlers.cancel();
    }
  }
  const up = (e: PointerEvent) => end('drop', point(e));
  const cancel = () => end('cancel');
  // A holder that leaves the page mid-carry, as a redrawn tab bar's can, loses the capture at the
  // document, not at itself.
  const lost = (e: PointerEvent) =>
    e.pointerId === event.pointerId && (e.target === held || e.target === document) && cancel();
  const hidden = () => document.visibilityState === 'hidden' && cancel();
  // Only the window's own blur ends it: a field or a tab that loses the focus to the press does not.
  const blurred = (e: FocusEvent) => !(e.target && 'nodeType' in e.target) && cancel();
  /** Says again where the carry is, as the key that has a drop copy goes down or up. */
  function copyKey(e: KeyboardEvent) {
    if (carrying && copying(e) !== (last.copies === true)) {
      last = withCopies(last, copying(e));
      handlers.move(last);
    }
  }
  function key(e: KeyboardEvent) {
    copyKey(e);
    if (!carrying || e.key !== 'Escape') {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    cancel();
  }
  const heard = new AbortController();
  const { signal } = heard;
  const first = { capture: true, signal };
  held.addEventListener('pointermove', moved, first);
  held.addEventListener('pointerup', up, first);
  held.addEventListener('pointercancel', cancel, first);
  document.addEventListener('lostpointercapture', lost, first);
  page.addEventListener('blur', blurred, { signal });
  page.addEventListener('keydown', key, first);
  page.addEventListener('keyup', copyKey, first);
  document.addEventListener('visibilitychange', hidden, first);
  document.addEventListener('selectstart', noSelecting, first);
  function stop() {
    heard.abort();
  }
}
