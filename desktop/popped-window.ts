/**
 * A panel's window of its own, as the main process keeps it for the Trunk and for GrimSpec. It is
 * a window in its own right, never the child of the window that popped it. It can sit behind that
 * window or on another screen, and stays put as that window moves. The window that popped it
 * still owns it, and closes it as it goes, once that window saves and closes. A quit closes it
 * too, and keeps it popped so it opens there the next time. What it shows is its owner's, and
 * saves as its owner saves. Where it is goes back to the layout as it moves or changes size. A
 * close by hand puts the panel back.
 */
import type { Bounds } from '../app/windowing/layout.ts';

export type { Bounds } from '../app/windowing/layout.ts';

/** What a watch on a popped panel's window asks of it. */
export interface PoppedWindow {
  /** Calls `listener` each time the window closes, moves or resizes. */
  on(event: 'close' | 'moved' | 'resized', listener: () => void): unknown;
  /** Calls `listener` once the window has closed. */
  once(event: 'closed', listener: () => void): unknown;
  /** The window's place and size, as it is when not maximized or full screen. */
  getNormalBounds(): Bounds;
  /** Closes the window. */
  close(): void;
}

/** What the popped window asks of the window that owns it. */
export interface OwnerWindow {
  /** Calls `listener` once the window has closed. */
  once(event: 'closed', listener: () => void): unknown;
  /** Stops a call of `listener` when the window closes. */
  off(event: 'closed', listener: () => void): unknown;
}

/** The least a popped window can be, and where it opens. */
export interface PoppedPlace extends Bounds {
  minWidth: number;
  minHeight: number;
}

/**
 * What a popped window opens with: the app's own options for every window, the system's title bar,
 * its least size and its place. It has no `parent`, so the system treats it as any other window.
 */
export function poppedOptions<Base extends object>(base: Base, place: PoppedPlace) {
  return { ...base, titleBarStyle: 'default' as const, ...place };
}

/** What the app hears of a popped window. */
export interface PoppedNews {
  /** Whether the app quits now, which keeps the panel popped for the next time. */
  quitting(): boolean;
  /** Where the window is now. */
  placed(bounds: Bounds): void;
  /** The window is gone: the person closed it, so its panel goes back, or its owner went. */
  closed(docks: boolean): void;
}

/**
 * Follows a panel's window of its own, which `owner` owns, until it closes. Only a close that the
 * window itself gets puts its panel back. Its owner closes it with no request, as Electron closes
 * a child window, and a quit keeps it popped.
 */
export function followPopped(popped: PoppedWindow, owner: OwnerWindow, news: PoppedNews): void {
  let docks = false;
  let withOwner = false;
  const place = () => news.placed(popped.getNormalBounds());
  // Where it opens is its place too, so a drop finds it before it moves.
  place();
  const closeWith = () => {
    withOwner = true;
    popped.close();
  };
  owner.once('closed', closeWith);
  popped.on('moved', place);
  popped.on('resized', place);
  popped.on('close', () => {
    docks = !withOwner && !news.quitting();
    place();
  });
  popped.once('closed', () => {
    owner.off('closed', closeWith);
    news.closed(docks);
  });
}

/** The screen a window's place shows on, if one does. A window off every screen has none. */
export function onScreen(
  bounds: Bounds | undefined,
  screens: readonly Bounds[],
): Bounds | undefined {
  if (!bounds) {
    return undefined;
  }
  const shows = screens.some(
    (screen) =>
      bounds.x < screen.x + screen.width &&
      bounds.x + bounds.width > screen.x &&
      bounds.y < screen.y + screen.height &&
      bounds.y + bounds.height > screen.y,
  );
  return shows ? bounds : undefined;
}

/** How much of the window that popped it a popped window takes, with no place of its own to go. */
const FIRST_SHARE = 0.75;

/**
 * Where a popped window opens with no place of its own on a screen. Either it never popped out
 * before, or where it was is on no screen now. It goes in the centre of the window that popped it,
 * at three quarters of that window's width and height, as a panel such as the compile needs the
 * room. It is never less than `least`.
 */
export function placedOver(owner: Bounds, least: { width: number; height: number }): Bounds {
  const width = Math.max(least.width, Math.round(owner.width * FIRST_SHARE));
  const height = Math.max(least.height, Math.round(owner.height * FIRST_SHARE));
  const x = Math.round(owner.x + (owner.width - width) / 2);
  return { x, y: Math.round(owner.y + (owner.height - height) / 2), width, height };
}
