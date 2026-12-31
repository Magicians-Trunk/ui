/** A resize of a split at one of its sashes, by the pointer or the keys, as every frame does it. */
import type { Layout, Rect } from './layout.ts';
import { dragEdge, evenEdge, putSharesBack, resizeEdge, sharesOf } from './layout-resize.ts';
import type { SplitShares } from './layout-resize.ts';
import type { Fit } from './layout-rects.ts';

/** What a resize needs from the frame that draws the layout. */
export interface ResizeHost {
  /** The layout of now. */
  layout: () => Layout;
  /** The box the panels fill. */
  box: () => Rect;
  /** What the frame draws the layout by besides its box. */
  fit: () => Fit;
  /** Takes the new layout and shows it. */
  commit: (next: Layout) => void;
}

/** A sash in the pointer's hand. */
interface Resizing {
  splitId: string;
  index: number;
  /** The split's weights and folds at the start, which a cancel puts back. */
  start: SplitShares;
  /** The layout that the moves work from. */
  from: Layout;
  /** The layout that the last move made. */
  shown: Layout;
  /** How far the pointer was from its start when `from` was the layout, in pixels. */
  base: number;
  /** How far the pointer was from its start at the last move, in pixels. */
  last: number;
}

/**
 * Resizes a split. A drag works from one state, so nothing drifts, until the layout changes. Then
 * it carries on from the new one.
 */
export function resizeSplit(host: ResizeHost) {
  let resizing: Resizing | undefined;

  return {
    /** Starts a drag of the sash `index` of the split `splitId`. */
    start: (splitId: string, index: number): void => {
      const from = host.layout();
      const start = sharesOf(from, splitId);
      resizing = { splitId, index, start, from, shown: from, base: 0, last: 0 };
    },
    /**
     * Drags the sash `delta` pixels from where the drag started, which also opens a folded part
     * beside it.
     */
    move: (delta: number): void => {
      if (!resizing) {
        return;
      }
      const now = host.layout();
      if (now !== resizing.shown) {
        resizing.from = now;
        resizing.base = resizing.last;
      }
      const { from, splitId, index, base } = resizing;
      resizing.last = delta;
      resizing.shown = dragEdge(from, splitId, index, delta - base, host.box(), host.fit());
      host.commit(resizing.shown);
    },
    /**
     * Ends the drag. A cancelled one puts back the split's weights and folds from its start, and
     * keeps every other change to the layout.
     */
    end: (cancelled: boolean): void => {
      if (cancelled && resizing) {
        host.commit(putSharesBack(host.layout(), resizing.start));
      }
      resizing = undefined;
    },
    /** Moves the sash `index` of the split `splitId` by `delta` pixels, as its keys do. */
    by: (splitId: string, index: number, delta: number): void => {
      host.commit(resizeEdge(host.layout(), splitId, index, delta, host.box(), host.fit()));
    },
    /** Gives the two parts beside the sash `index` of the split `splitId` the same room. */
    even: (splitId: string, index: number): void => {
      host.commit(evenEdge(host.layout(), splitId, index, host.box(), host.fit()));
    },
  };
}
