import { isElement } from '../windowing/follow-press.ts';

/** Whether an element scrolls along one axis, wherever along it the element is now. */
function scrollsAlong(element: Element, across: boolean): boolean {
  const { overflowX, overflowY } = getComputedStyle(element);
  const overflow = across ? overflowX : overflowY;
  if (overflow !== 'auto' && overflow !== 'scroll') {
    return false;
  }
  const more = across
    ? element.scrollWidth - element.clientWidth
    : element.scrollHeight - element.clientHeight;
  return more > 0;
}

/**
 * Keeps a wheel over a box's contents from the network where something under the pointer scrolls
 * along the wheel's axis, also at its end, so the box stays in view. Any other wheel pans the network.
 */
export function keepOwnScroll(event: WheelEvent) {
  const across = Math.abs(event.deltaX) > Math.abs(event.deltaY);
  const within = event.composedPath();
  const own = within.slice(0, within.indexOf(event.currentTarget!) + 1);
  if (own.some((each) => isElement(each) && scrollsAlong(each, across))) {
    event.stopPropagation();
  }
}
