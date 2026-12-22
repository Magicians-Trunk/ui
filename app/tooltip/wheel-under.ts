/** The wheel over a tooltip that takes the pointer, which goes to what the tooltip covers. */

/** What lets the person scroll a box, as a value of its `overflow` on either axis. */
const SCROLLS = /auto|scroll/u;

/** Scrolls a box, on the axes where the person can scroll it, and says whether it moved. */
function scrolled(box: Element, left: number, top: number) {
  const { overflowX, overflowY } = getComputedStyle(box);
  const page = box === document.documentElement;
  const before = { left: box.scrollLeft, top: box.scrollTop };
  box.scrollBy({
    left: page || SCROLLS.test(overflowX) ? left : 0,
    top: page || SCROLLS.test(overflowY) ? top : 0,
    behavior: 'instant',
  });
  return box.scrollLeft !== before.left || box.scrollTop !== before.top;
}

/**
 * Gives a turn of the wheel on a tooltip to what is under it. What is there hears it first, as a
 * node editor that pans does. If it leaves the turn to the browser, the nearest box around it that
 * can move that way scrolls, or else the page. A zoom, which holds Ctrl, stays the browser's.
 */
export function wheelUnder(event: WheelEvent & { currentTarget: Node }) {
  // Read before the copy: Firefox gives both in pixels only when nothing read `deltaMode` first.
  const { deltaX, deltaY } = event;
  const tooltip = event.currentTarget;
  const under = document
    .elementsFromPoint(event.clientX, event.clientY)
    .find((each) => !tooltip.contains(each))!;
  const free = under.dispatchEvent(new WheelEvent('wheel', event));
  if (free && event.ctrlKey) {
    return;
  }
  event.preventDefault();
  let box: Element | null = free ? under : null;
  while (box && !scrolled(box, deltaX, deltaY)) {
    box = box.parentElement;
  }
}
