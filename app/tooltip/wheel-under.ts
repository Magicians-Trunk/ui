/** The wheel over a tooltip that takes the pointer, which goes to what the tooltip covers. */

/** What lets the person scroll a box, as a value of its `overflow` on an axis. */
const SCROLLS = /auto|scroll/u;
/** What locks the page, as a value of `overflow` on the root or the body. */
const LOCKS = /hidden|clip/u;
/** What keeps a scroll that reaches a box's end from what holds the box. */
const CONTAINS = /contain|none/u;
/** The height of a line with a `normal` line height, in its font's size. */
const NORMAL_LINE = 1.2;

/** The two axes a box scrolls on, by the names that its style and its sizes give them. */
const ACROSS = {
  overflow: 'overflow-x',
  overscroll: 'overscroll-behavior-x',
  start: 'scrollLeft',
  size: 'clientWidth',
} as const;
const DOWN = {
  overflow: 'overflow-y',
  overscroll: 'overscroll-behavior-y',
  start: 'scrollTop',
  size: 'clientHeight',
} as const;
type Axis = typeof ACROSS | typeof DOWN;

/** How far a turn goes on an axis: `by` in pixels, lines or pages, as `mode` says. */
interface Turn {
  axis: Axis;
  by: number;
  mode: number;
}

/** Whether the person can scroll a box on an axis. A lock on the root or the body holds the page. */
function scrolls(box: Element, { overflow }: Axis) {
  const styleOf = (element: Element) => getComputedStyle(element).getPropertyValue(overflow);
  return box === document.documentElement
    ? ![box, document.body].some((each) => LOCKS.test(styleOf(each)))
    : SCROLLS.test(styleOf(box));
}

/** How many pixels a turn moves a box. */
function pixelsOf(box: Element, { axis, by, mode }: Turn) {
  if (mode === WheelEvent.DOM_DELTA_LINE) {
    const { lineHeight, fontSize } = getComputedStyle(box);
    return by * (Number.parseFloat(lineHeight) || Number.parseFloat(fontSize) * NORMAL_LINE);
  }
  return mode === WheelEvent.DOM_DELTA_PAGE ? by * box[axis.size] : by;
}

/** Scrolls a box by a turn on one axis. Says whether the turn ends there, and goes no further. */
function endsAt(box: Element, turn: Turn) {
  const { axis } = turn;
  if (!scrolls(box, axis)) {
    return false;
  }
  const before = box[axis.start];
  const by = pixelsOf(box, turn);
  box.scrollBy({ [axis === DOWN ? 'top' : 'left']: by, behavior: 'instant' });
  const overscroll = getComputedStyle(box).getPropertyValue(axis.overscroll);
  return box[axis.start] !== before || CONTAINS.test(overscroll);
}

/** Scrolls the nearest box, at an element or around it, that can move by a turn, or else the page. */
function scrollFrom(under: Element, turn: Turn) {
  let box: Element | null = under;
  while (box && !endsAt(box, turn)) {
    box = box.parentElement;
  }
}

/**
 * Gives a turn of the wheel on a tooltip to what is under it. What is there hears a copy, and can
 * use it for itself, as a node editor that pans does. If it leaves the turn to the browser, what is
 * there scrolls. A zoom, which holds Ctrl, stays the browser's. The window hears the turn first,
 * and stops it, so that the rest of the page hears the copy alone.
 *
 * @returns Whether what is under the tooltip used the turn for itself.
 */
export function wheelUnder(event: WheelEvent, tooltip: Element) {
  if (!event.composedPath().includes(tooltip)) {
    return false;
  }
  event.stopImmediatePropagation();
  // The deltas come before the mode: Firefox gives pixels only when nothing read the mode first.
  const { deltaX, deltaY, deltaMode: mode } = event;
  const under = document
    .elementsFromPoint(event.clientX, event.clientY)
    .find((each) => !tooltip.contains(each))!;
  if (!under.dispatchEvent(new WheelEvent('wheel', event))) {
    event.preventDefault();
    return true;
  }
  if (!event.ctrlKey) {
    event.preventDefault();
    scrollFrom(under, { axis: ACROSS, by: deltaX, mode });
    scrollFrom(under, { axis: DOWN, by: deltaY, mode });
  }
  return false;
}
