/** Windows of their own that hold an editor group, with its own tab bar. */
import { describe, expect, it } from 'vite-plus/test';
import { allPanels, createLayout } from '../../app/windowing/layout.ts';
import type { Layout } from '../../app/windowing/layout.ts';
import { checkLayout } from '../../app/windowing/layout-check.ts';
import { dock, placePopped, popOut, popOutOwn } from '../../app/windowing/layout-popped.ts';
import {
  joinWindow,
  poppedWindows,
  showInWindow,
  windowHolding,
} from '../../app/windowing/layout-popped-windows.ts';

const at = { x: 40, y: 60, width: 320, height: 480 };
const elsewhere = { x: 400, y: 60, width: 320, height: 480 };

/** A window with b, its own, and c, which joined it. */
const twoInOne = (): Layout =>
  joinWindow(popOut(createLayout(['a', 'b', 'c', 'd']), 'b', at), 'c', 'b');

describe('a window of its own', () => {
  it('holds its own tab alone at first, named for it', () => {
    const state = popOut(createLayout(['a', 'b']), 'b', at);
    expect(poppedWindows(state)).toEqual([{ name: 'b', tabs: ['b'], shows: 'b', bounds: at }]);
  });

  it('takes a tab from the window, which keeps where it came from, and shows it', () => {
    const state = twoInOne();
    expect(allPanels(state)).toEqual(['a', 'd']);
    expect(poppedWindows(state)).toEqual([{ name: 'b', tabs: ['b', 'c'], shows: 'c', bounds: at }]);
    expect(state.popped[1]).toMatchObject({ panel: 'c', from: 'g1', window: 'b', bounds: at });
    expect(windowHolding(state, 'c')?.name).toBe('b');
    expect(windowHolding(state, 'a')).toBeUndefined();
  });

  it('takes a tab at a place among its tabs, and one from another window', () => {
    const both = popOut(twoInOne(), 'd', elsewhere);
    const moved = joinWindow(both, 'd', 'b', { index: 0 });
    expect(poppedWindows(moved)).toEqual([
      { name: 'b', tabs: ['d', 'b', 'c'], shows: 'd', bounds: at },
    ]);
    // It keeps the group it came from in the main window.
    expect(moved.popped.find(({ panel }) => panel === 'd')?.from).toBe('g1');
  });

  it('takes a tab its place keeps itself, with where it came from', () => {
    const state = joinWindow(twoInOne(), 'document:k', 'b', { from: 'editor' });
    expect(state.popped.at(-1)).toMatchObject({ panel: 'document:k', from: 'editor', window: 'b' });
    // With nowhere it came from, it stays out: a popped tab always has a place to go back to.
    const nowhere = twoInOne();
    expect(joinWindow(nowhere, 'document:k', 'b')).toBe(nowhere);
  });

  it('refuses a tab it has, a window that is not open, and the last panel of the main window', () => {
    const state = twoInOne();
    expect(joinWindow(state, 'c', 'b')).toBe(state);
    expect(joinWindow(state, 'a', 'nowhere')).toBe(state);
    const last = popOut(createLayout(['a', 'b']), 'b', at);
    expect(joinWindow(last, 'a', 'b')).toBe(last);
  });

  it('shows the tab chosen, and keeps its place for every tab as it moves', () => {
    const state = placePopped(showInWindow(twoInOne(), 'b'), 'c', elsewhere);
    expect(poppedWindows(state)).toEqual([
      { name: 'b', tabs: ['b', 'c'], shows: 'b', bounds: elsewhere },
    ]);
    expect(showInWindow(state, 'a')).toBe(state);
  });

  it('lets a tab go back on its own, and keeps its name for the tabs left', () => {
    const back = dock(twoInOne(), 'b');
    expect(allPanels(back)).toContain('b');
    expect(poppedWindows(back)).toEqual([{ name: 'b', tabs: ['c'], shows: 'c', bounds: at }]);
    // The tab it was named for opens a window of its own again, under a new window id.
    const again = popOut(back, 'b', elsewhere);
    expect(poppedWindows(again).map(({ name, tabs }) => [name, tabs])).toEqual([
      ['b', ['c']],
      [`w${back.nextId}`, ['b']],
    ]);
    expect(again.nextId).toBe(back.nextId + 1);
    const own = popOutOwn(back, 'b', 'g1');
    expect(poppedWindows(own).at(-1)?.name).toBe(`w${back.nextId}`);
    expect(back.nextId).toBe(own.nextId - 1);
  });

  it('leaves the other windows as they are, and joins one that has no place yet', () => {
    const two = popOut(popOut(createLayout(['a', 'b', 'c', 'd']), 'b'), 'c', elsewhere);
    const joined = joinWindow(two, 'd', 'b');
    expect(poppedWindows(joined)).toEqual([
      { name: 'b', tabs: ['b', 'd'], shows: 'd' },
      { name: 'c', tabs: ['c'], shows: 'c', bounds: elsewhere },
    ]);
    const placed = placePopped(joined, 'b', at);
    expect(poppedWindows(placed).map(({ bounds }) => bounds)).toEqual([at, elsewhere]);
  });

  it('is kept and read back with its tabs, the one it shows and its name', () => {
    const state = twoInOne();
    expect(checkLayout(structuredClone(state))).toEqual(state);
  });
});
