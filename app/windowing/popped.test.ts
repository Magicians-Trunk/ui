// @vitest-environment node
import { describe, expect, it } from 'vite-plus/test';
import {
  activate,
  allPanels,
  createLayout,
  locate,
  movePanel,
  removePanel,
} from '../../app/windowing/layout.ts';
import { checkLayout, eachOnce } from '../../app/windowing/layout-check.ts';
import {
  canPopOut,
  dock,
  dockOwn,
  lastPlaceOf,
  placePopped,
  popOutOwn,
  popOut,
  poppedOf,
} from '../../app/windowing/layout-popped.ts';
import { onScreen } from '../../desktop/popped-window.ts';

const at = { x: 40, y: 60, width: 320, height: 480 };
const screens = [{ x: 0, y: 0, width: 1440, height: 900 }];

describe('a panel in a window of its own', () => {
  it('leaves the window, keeping the group it came from and its place', () => {
    const state = popOut(createLayout(['a', 'b']), 'b', at);
    expect(allPanels(state)).toEqual(['a']);
    expect(state.popped).toEqual([{ panel: 'b', from: 'g1', bounds: at }]);
    expect(poppedOf(state, 'b')?.bounds).toEqual(at);
    expect(poppedOf(state, 'a')).toBeUndefined();
    expect(popOut(createLayout(['a', 'b']), 'b').popped).toEqual([{ panel: 'b', from: 'g1' }]);
  });

  it('never takes the last panel out of the window, nor one it does not hold', () => {
    const one = createLayout(['a']);
    expect(canPopOut(one, 'a')).toBe(false);
    expect(popOut(one, 'a')).toBe(one);
    const two = popOut(createLayout(['a', 'b']), 'b');
    expect(canPopOut(two, 'b')).toBe(false);
    expect(popOut(two, 'b')).toBe(two);
  });

  it('takes the last panel out beside a lasting group, which keeps the window something to show', () => {
    const lasting = structuredClone(createLayout(['a']));
    if (lasting.root.type === 'group') {
      lasting.root.lasting = true;
    }
    expect(canPopOut(lasting, 'a')).toBe(true);
  });

  it('keeps where its window moves to, and nothing for a panel that is not popped', () => {
    const state = popOut(createLayout(['a', 'b']), 'b');
    const moved = { ...at, x: 400 };
    expect(poppedOf(placePopped(state, 'b', moved), 'b')?.bounds).toEqual(moved);
    expect(poppedOf(state, 'b')?.bounds).toBeUndefined();
    expect(placePopped(state, 'a', moved)).toBe(state);
  });

  it('goes back as the active tab of its group, or the first group once its own has gone', () => {
    const state = popOut(activate(createLayout(['a', 'b', 'c']), 'a'), 'b');
    const back = dock(state, 'b');
    expect(back.popped).toEqual([]);
    expect(locate(back, 'b')).toMatchObject({ kind: 'group', holder: { id: 'g1', active: 'b' } });
    const split = movePanel(createLayout(['a', 'b']), 'b', {
      kind: 'split',
      groupId: 'g1',
      side: 'right',
    });
    const alone = popOut(split, 'b');
    expect(locate(dock(alone, 'b'), 'b')?.holder).toMatchObject({ id: 'g1' });
    expect(dock(state, 'a')).toBe(state);
  });

  it('goes back to the drawer it came from, which slides out to show it', () => {
    const drawn = movePanel(createLayout(['a', 'b']), 'b', { kind: 'drawer', edge: 'right' });
    const state = popOut(drawn, 'b');
    expect(state.popped).toEqual([{ panel: 'b', from: 'drawer:right' }]);
    const back = dock(state, 'b');
    expect(back.drawers.right).toMatchObject({ panels: ['b'], active: 'b', open: true });
  });

  it('is kept and read back, and a layout holding it twice is refused', () => {
    const state = popOut(createLayout(['a', 'b']), 'b', at);
    expect(checkLayout(structuredClone(state))).toEqual(state);
    const twice = { ...state, popped: [...state.popped, { panel: 'a', from: 'g1' }] };
    expect(eachOnce(twice)).toBe(false);
    expect(checkLayout({ ...state, popped: [{ panel: 'b', from: 'g1', bounds: {} }] })).toBe(
      undefined,
    );
    expect(checkLayout(removePanel(state, 'a'))).toEqual(removePanel(state, 'a'));
  });

  it('opens where it was only while a screen still shows that place', () => {
    expect(onScreen(at, screens)).toEqual(at);
    expect(onScreen({ ...at, x: 2000 }, screens)).toBeUndefined();
    expect(onScreen({ ...at, y: -600 }, screens)).toBeUndefined();
    expect(onScreen({ ...at, x: -400 }, screens)).toBeUndefined();
    expect(onScreen({ ...at, y: 1000 }, screens)).toBeUndefined();
    expect(onScreen(undefined, screens)).toBeUndefined();
  });
});

describe('a tab its place keeps itself, in a window of its own', () => {
  it('leaves the layout as it is, keeping only where it came from and where its window is', () => {
    const state = createLayout(['editor']);
    const out = popOutOwn(state, 'document:a', 'editor', at);
    expect(allPanels(out)).toEqual(['editor']);
    expect(out.popped).toEqual([{ panel: 'document:a', from: 'editor', bounds: at }]);
    expect(popOutOwn(out, 'document:a', 'editor')).toBe(out);
    expect(popOutOwn(state, 'document:b', 'editor').popped).toEqual([
      { panel: 'document:b', from: 'editor' },
    ]);
    expect(poppedOf(placePopped(out, 'document:a', { ...at, x: 9 }), 'document:a')?.bounds!.x).toBe(
      9,
    );
  });

  it('comes back by leaving the popped, and nothing changes for one that is not popped', () => {
    const out = popOutOwn(createLayout(['editor']), 'document:a', 'editor');
    const back = dockOwn(out, 'document:a');
    expect(back.popped).toEqual([]);
    expect(allPanels(back)).toEqual(['editor']);
    expect(dockOwn(back, 'document:a')).toBe(back);
  });
});

describe('where a popped window was, once it is back', () => {
  it('is kept, and a panel popped out again opens there, unless it is given a place', () => {
    const out = placePopped(popOut(createLayout(['a', 'b']), 'b'), 'b', at);
    const back = dock(out, 'b');
    expect(lastPlaceOf(back, 'b')).toEqual(at);
    expect(poppedOf(popOut(back, 'b'), 'b')?.bounds).toEqual(at);
    const elsewhere = { ...at, x: 900 };
    expect(poppedOf(popOut(back, 'b', elsewhere), 'b')?.bounds).toEqual(elsewhere);
    // One that never had a window of its own has no place kept.
    expect(lastPlaceOf(back, 'a')).toBeUndefined();
    expect(dock(popOut(createLayout(['a', 'b']), 'b'), 'b').lastPlaces).toBeUndefined();
  });

  it('is kept for a tab its place keeps itself too, and read back with the layout', () => {
    const out = popOutOwn(createLayout(['editor']), 'document:a', 'editor', at);
    const back = dockOwn(out, 'document:a');
    expect(back.lastPlaces).toEqual({ 'document:a': at });
    expect(poppedOf(popOutOwn(back, 'document:a', 'editor'), 'document:a')?.bounds).toEqual(at);
    expect(checkLayout(JSON.parse(JSON.stringify(back)))).toEqual(back);
    expect(checkLayout({ ...back, lastPlaces: { 'document:a': { x: 1 } } })).toBeUndefined();
  });
});
