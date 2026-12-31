/** Where the drawers of a layout are drawn, with their strips and sashes, and the area they leave. */
import type { Edge, Layout, Rect } from './layout.ts';

/** Where an open drawer of `size` pixels is drawn at its edge of the area. */
export function drawerRect(edge: Edge, size: number, area: Rect): Rect {
  if (edge === 'left') {
    return { ...area, w: size };
  }
  if (edge === 'right') {
    return { ...area, x: area.x + area.w - size, w: size };
  }
  return { ...area, y: area.y + area.h - size, h: size };
}

/** Where a drawer's strip is drawn, inside the box. */
export function railRect(edge: Edge, box: Rect, area: Rect, s: number): Rect {
  if (edge === 'left') {
    return { ...box, w: s };
  }
  if (edge === 'right') {
    return { ...box, x: box.x + box.w - s, w: s };
  }
  return { ...area, y: box.y + box.h - s, h: s };
}

/** Where a drawer's sash is drawn, beside it. */
export function resizeRect(edge: Edge, rect: Rect, band: number): Rect {
  if (edge === 'left') {
    return { ...rect, x: rect.x + rect.w, w: band };
  }
  if (edge === 'right') {
    return { ...rect, x: rect.x - band, w: band };
  }
  return { ...rect, y: rect.y - band, h: band };
}

/** The main area: the box, less the strips of the drawers that hold something. */
export function mainArea(state: Layout, box: Rect, s: number): Rect {
  const rail = (edge: Edge) => (state.drawers[edge].panels.length > 0 ? s : 0);
  return {
    x: box.x + rail('left'),
    y: box.y,
    w: box.w - rail('left') - rail('right'),
    h: box.h - rail('bottom'),
  };
}
