import { pageBackground } from './window-colours.ts';

/** How a window starts, the same for every window, so none shows anything but its page's theme. */

/** How long a window waits for its page before it shows anyway, as a page may never paint. */
export const PAINT_WAIT_MS = 2000;

/** A new window's options: hidden, and in its page's colour for when it shows. */
export const unpainted = (dark: boolean) => ({
  show: false,
  backgroundColor: pageBackground(dark),
});

/** What the show of a window asks of it. */
export interface HiddenWindow {
  /** Calls `listener` once the window's page has painted. */
  once(event: 'ready-to-show', listener: () => void): unknown;
  /** Whether the window has closed for good. */
  isDestroyed(): boolean;
  /** Whether the window shows. */
  isVisible(): boolean;
  /** Shows the window. */
  show(): void;
}

/** Shows a hidden window once its page has painted, so what comes up is already in its theme. */
export function showWhenPainted(window: HiddenWindow): void {
  const show = () => {
    clearTimeout(waiting);
    if (!window.isDestroyed() && !window.isVisible()) {
      window.show();
    }
  };
  const waiting = setTimeout(show, PAINT_WAIT_MS);
  window.once('ready-to-show', show);
}
