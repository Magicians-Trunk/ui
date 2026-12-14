/**
 * Which of two things the page paints on top, for tests, whose page lays nothing out, so cannot say
 * what is under a point. Each surface the page opens, as a menu, a modal or the tooltip, is a box
 * of its own in the page's body, and the browser paints those boxes by their layer, their
 * `z-index`, and in the same layer the later in the page over the earlier.
 */

/** The box in the page's body that holds an element. */
function surfaceOf(element: Element) {
  let box = element;
  while (box.parentElement && box.parentElement !== document.body) {
    box = box.parentElement;
  }
  return box;
}

/** The layer a surface paints in: its `z-index`, or the page's own, 0, with none. */
const layerOf = (box: Element) => Number.parseInt(getComputedStyle(box).zIndex, 10) || 0;

/** Whether the browser paints `over` on top of `under`, each on the surface that holds it. */
export function paintsOver(over: Element, under: Element) {
  const [top, bottom] = [surfaceOf(over), surfaceOf(under)];
  if (top === bottom) {
    throw new Error('Both are on the one surface.');
  }
  if (layerOf(top) !== layerOf(bottom)) {
    return layerOf(top) > layerOf(bottom);
  }
  return Boolean(bottom.compareDocumentPosition(top) & Node.DOCUMENT_POSITION_FOLLOWING);
}
