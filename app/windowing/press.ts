/**
 * What a frame's page does with the pointer and keys on its panels' edges: the pieces the Trunk's
 * frame and GrimSpec's window share, with no Electron.
 */
import type { Direction, Rect } from './layout.ts';

/** A rem, in pixels, as a page that shows in a window draws it now. */
export const remIn = (page: Document) =>
  Number.parseFloat(page.defaultView!.getComputedStyle(page.documentElement).fontSize);

/** The style that puts an element at `rect`, from a view's corner at `origin`. */
export const placed = (rect: Rect, origin: { x: number; y: number } = { x: 0, y: 0 }) => ({
  left: `${rect.x - origin.x}px`,
  top: `${rect.y - origin.y}px`,
  width: `${rect.w}px`,
  height: `${rect.h}px`,
});

/**
 * Follows a press on a resize edge, and reports the whole distance from where it started. A release,
 * a cancelled pointer and a lost capture each end it, once: `done` runs, and no later move counts.
 */
export function pressEdge(
  event: PointerEvent,
  read: (e: PointerEvent) => number,
  moved: (delta: number) => void,
  done: () => void,
) {
  const target = event.currentTarget;
  if (!(target instanceof HTMLElement)) {
    return;
  }
  const edge = target;
  const page = edge.ownerDocument;
  edge.setPointerCapture(event.pointerId);
  const from = read(event);
  const move = (m: PointerEvent) => moved(read(m) - from);
  function end() {
    edge.removeEventListener('pointermove', move);
    edge.removeEventListener('pointerup', end);
    edge.removeEventListener('pointercancel', end);
    page.removeEventListener('lostpointercapture', lost, true);
    done();
  }
  // An edge that leaves the page loses the capture at the document, not at itself.
  function lost(e: PointerEvent) {
    if (e.pointerId === event.pointerId && (e.target === edge || e.target === page)) {
      end();
    }
  }
  edge.addEventListener('pointermove', move);
  edge.addEventListener('pointerup', end);
  edge.addEventListener('pointercancel', end);
  page.addEventListener('lostpointercapture', lost, true);
}

/** Further than any window is wide: Home and End take an edge as far as it goes. */
const allTheWay = 100_000;

/**
 * How far a key moves a resize edge, in pixels, or nothing for a key that doesn't. The arrows
 * across the edge move it a step. Home and End take it as far as each side's least lets it go.
 */
export function keyedEdge(key: string, dir: Direction, step: number): number | undefined {
  const [back, on] = dir === 'row' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
  const moves: Record<string, number> = {
    [back]: -step,
    [on]: step,
    Home: -allTheWay,
    End: allTheWay,
  };
  return moves[key];
}

/**
 * A press that goes on a run of clicks, as a double-click's second does, selects no text. Once
 * the first click of the run has changed the page, the second lands on whatever took its place,
 * such as the panels of a group that came back, and would select a word there.
 */
function pressInRun(this: Document, event: MouseEvent) {
  if (event.detail > 1) {
    event.preventDefault();
    return;
  }
  this.removeEventListener('mousedown', pressInRun, true);
}

/**
 * Keeps the rest of a run of clicks on `page` from selecting text, after a click that changed the
 * page. The next press that starts a run of its own selects as it always does.
 */
export function selectNothingInRun(page: Document): void {
  page.addEventListener('mousedown', pressInRun, true);
}
