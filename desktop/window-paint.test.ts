import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { pageBackground } from './window-colours.ts';
import { PAINT_WAIT_MS, showWhenPainted, unpainted } from './window-paint.ts';

/** A window that has never shown. */
function hiddenWindow() {
  const events = new EventEmitter();
  const window = {
    once: (event: 'ready-to-show', listener: () => void) => events.once(event, listener),
    isDestroyed: vi.fn<() => boolean>(() => false),
    isVisible: vi.fn<() => boolean>(() => false),
    show: vi.fn<() => void>(() => {
      window.isVisible.mockReturnValue(true);
    }),
  };
  return { window, painted: () => events.emit('ready-to-show') };
}

describe('how a window starts', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts hidden, in the colour of the theme showing', () => {
    expect(unpainted(true)).toEqual({ show: false, backgroundColor: pageBackground(true) });
    expect(unpainted(false)).toEqual({ show: false, backgroundColor: pageBackground(false) });
    expect(pageBackground(true)).not.toBe(pageBackground(false));
  });

  it('shows once its page has painted, and not before', () => {
    const { window, painted } = hiddenWindow();
    showWhenPainted(window);
    expect(window.show).not.toHaveBeenCalled();
    painted();
    expect(window.show).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(PAINT_WAIT_MS);
    expect(window.show).toHaveBeenCalledOnce();
  });

  it('shows anyway when its page never paints', () => {
    const { window } = hiddenWindow();
    showWhenPainted(window);
    vi.advanceTimersByTime(PAINT_WAIT_MS);
    expect(window.show).toHaveBeenCalledOnce();
  });

  it('leaves a window that was closed while it waited', () => {
    const { window } = hiddenWindow();
    showWhenPainted(window);
    window.isDestroyed.mockReturnValue(true);
    vi.advanceTimersByTime(PAINT_WAIT_MS);
    expect(window.show).not.toHaveBeenCalled();
  });

  it('leaves a window that is already showing', () => {
    const { window, painted } = hiddenWindow();
    showWhenPainted(window);
    window.isVisible.mockReturnValue(true);
    painted();
    expect(window.show).not.toHaveBeenCalled();
  });
});
