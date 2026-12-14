import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vite-plus/test';
import { followPopped, placedOver, poppedOptions } from './popped-window.ts';
import type { PoppedNews } from './popped-window.ts';

const place = { x: 10, y: 20, width: 300, height: 400 };

/** A window as Electron's emits: a close asks first, unless it goes at once. */
function windowOf() {
  const window = Object.assign(new EventEmitter(), {
    destroyed: false,
    getNormalBounds: () => place,
    isDestroyed: () => window.destroyed,
    close() {
      window.emit('close');
      window.gone();
    },
    gone() {
      window.destroyed = true;
      window.emit('closed');
    },
  });
  return window;
}

function following(quitting = false) {
  const popped = windowOf();
  const owner = windowOf();
  const news = {
    quitting: () => quitting,
    placed: vi.fn<PoppedNews['placed']>(),
    closed: vi.fn<PoppedNews['closed']>(),
  };
  followPopped(popped, owner, news);
  return { popped, owner, news };
}

describe("a panel's window of its own", () => {
  it('opens as a window in its own right, with no parent, at its place', () => {
    const options = poppedOptions(
      { webPreferences: { sandbox: true } },
      { ...place, minWidth: 240, minHeight: 200 },
    );
    expect(options).toEqual({
      webPreferences: { sandbox: true },
      titleBarStyle: 'default',
      minWidth: 240,
      minHeight: 200,
      ...place,
    });
    expect(options).not.toHaveProperty('parent');
  });

  it('says where it is as it opens, moves and changes size, and as it closes', () => {
    const { popped, news } = following();
    expect(news.placed).toHaveBeenCalledExactlyOnceWith(place);
    popped.emit('moved');
    popped.emit('resized');
    expect(news.placed).toHaveBeenCalledTimes(3);
    popped.close();
    expect(news.placed).toHaveBeenCalledTimes(4);
    expect(news.placed).toHaveBeenLastCalledWith(place);
  });

  it('puts its panel back when it is closed by hand', () => {
    const { popped, owner, news } = following();
    popped.close();
    expect(news.closed).toHaveBeenCalledExactlyOnceWith(true);
    owner.close();
    expect(news.closed).toHaveBeenCalledOnce();
  });

  it('closes with its owner, keeping its panel popped', () => {
    const { owner, popped, news } = following();
    owner.close();
    expect(popped.isDestroyed()).toBe(true);
    expect(news.closed).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('keeps its panel popped when Electron closes it before its owner, at once', () => {
    const { popped, owner, news } = following();
    popped.gone();
    owner.close();
    expect(news.closed).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('keeps its panel popped for the next time when a quit closes it', () => {
    const { popped, news } = following(true);
    popped.close();
    expect(news.closed).toHaveBeenCalledExactlyOnceWith(false);
  });
});

describe('where a popped window opens with no place of its own on a screen', () => {
  const owner = { x: 100, y: 50, width: 1200, height: 800 };
  const least = { width: 240, height: 200 };

  it('takes three quarters of the window that popped it, in its middle', () => {
    expect(placedOver(owner, least)).toEqual({ x: 250, y: 150, width: 900, height: 600 });
  });

  it('is never less than its least', () => {
    const small = { x: 0, y: 0, width: 200, height: 100 };
    expect(placedOver(small, least)).toEqual({ x: -20, y: -50, width: 240, height: 200 });
  });
});
