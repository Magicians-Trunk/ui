import { isElement } from '../windowing/follow-press.ts';

/** Whether an element can scroll further along one axis, the way that `by` goes. */
function scrollsOn(element: Element, across: boolean, by: number): boolean {
  const style = getComputedStyle(element);
  const overflow = across ? style.overflowX : style.overflowY;
  if (overflow !== 'auto' && overflow !== 'scroll') {
    return false;
  }
  const at = across ? element.scrollLeft : element.scrollTop;
  const most = across
    ? element.scrollWidth - element.clientWidth
    : element.scrollHeight - element.clientHeight;
  // A zoomed page scrolls by parts of a pixel, so the end can be up to a pixel away.
  return by > 0 ? at < most - 1 : at > 0;
}

/**
 * Keeps a wheel over a box's contents from the network where something under the pointer can scroll
 * the way that the wheel goes. Any other wheel goes on, and pans the network.
 */
export function keepOwnScroll(event: WheelEvent) {
  const across = Math.abs(event.deltaX) > Math.abs(event.deltaY);
  const by = across ? event.deltaX : event.deltaY;
  const within = event.composedPath();
  const own = within.slice(0, within.indexOf(event.currentTarget!) + 1);
  if (own.some((each) => isElement(each) && scrollsOn(each, across, by))) {
    event.stopPropagation();
  }
}
