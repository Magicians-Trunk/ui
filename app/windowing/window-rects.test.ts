// @vitest-environment node
import { describe, expect, it } from 'vite-plus/test';
import { must } from './layout.ts';
import type { Group, Layout } from './layout.ts';
import {
  fitOf,
  foldedIn,
  showGroupIn,
  showIn,
  stripHolding,
  stripPlace,
  windowRects,
} from './window-rects.ts';
import type { WindowFit } from './window-rects.ts';
import { BASE_REM, pixels } from './sizes.ts';
import { first, group as groupOf, split, withBottom } from '../../test/split-app.ts';

const metrics = pixels();
/** The page needs 20rem of rows under its tab bar. */
const rows = (group: Group) => (group.id === 'page' ? 20 : 0);
const fit = (w: number, h: number, fold = true): WindowFit => ({
  box: { x: 0, y: 0, w, h },
  fold,
  keep: 'page',
  rem: BASE_REM,
});
/** A least width of a tab, in rem, that the right group has too little room for. */
const LEAST_TAB = 11;
const leastTab = () => LEAST_TAB;
const tabWidth = (at: WindowFit) =>
  windowRects(first(), at).groups.find(({ id }) => id === 'right')!.tabs[0]!.rect.w;
const widthOf = (layout: Layout, at: WindowFit, id: string) =>
  must(windowRects(layout, at).nodes[id]).w;
const underFolded = (layout: Layout, at: WindowFit) =>
  foldedIn(layout, windowRects(layout, at), 'under');

describe('windowRects()', () => {
  it('shares a wide window by the weights, with no most on any group', () => {
    const wide = fit(2560, 800);
    const shared = 2560 - 2 * metrics.gutter;
    expect(widthOf(first(), wide, 'left')).toBe(Math.round((shared * 16) / 80));
    expect(widthOf(first(), wide, 'right')).toBe(Math.round((shared * 18) / 80));
  });

  it('folds the group under the page in a window too short for both, and opens it as it grows', () => {
    // The page and the group under it need two panels' least and the edge between them.
    expect(underFolded(withBottom(), fit(1280, 2 * metrics.least + metrics.gutter - 1))).toBe(true);
    expect(underFolded(withBottom(), fit(1280, 800))).toBe(false);
  });

  it('folds nothing when the app turns folding off', () => {
    expect(underFolded(withBottom(), fit(1280, 300, false))).toBe(false);
  });

  it('draws no tab narrower than the least that the app gives for its bar', () => {
    expect(tabWidth(fit(1280, 800))).toBeLessThan(LEAST_TAB * BASE_REM);
    expect(tabWidth({ ...fit(1280, 800), leastTab })).toBe(LEAST_TAB * BASE_REM);
  });

  it("keeps the page open last, at the page's rem, with the rows each group needs", () => {
    expect(fitOf({ ...fit(1280, 800), rows, leastTab })).toEqual({
      room: { keep: 'page', fold: true },
      rem: BASE_REM,
      rows,
      leastTab,
    });
    // With room for two groups at the base least, the page's rows need more, and the group under it folds.
    expect(underFolded(withBottom(), fit(1280, 400))).toBe(false);
    expect(underFolded(withBottom(), { ...fit(1280, 400), rows })).toBe(true);
  });
});

describe('showGroupIn()', () => {
  it('shows a group, as showIn shows a panel, and never folds the kept group for it', () => {
    expect(underFolded(showGroupIn(withBottom(), 'under', fit(1280, 800)), fit(1280, 800))).toBe(
      false,
    );
    const short = fit(1280, 300);
    expect(underFolded(showGroupIn(withBottom(), 'under', short), short)).toBe(true);
  });
});

describe('showIn()', () => {
  it('shows a panel there is room for', () => {
    const shown = showIn(withBottom(), 'b', fit(1280, 800));
    expect(underFolded(shown, fit(1280, 800))).toBe(false);
  });

  it('never folds the kept group to make room for another', () => {
    const short = fit(1280, 300);
    const shown = showIn(withBottom(), 'b', short);
    expect(underFolded(shown, short)).toBe(true);
    expect(foldedIn(shown, windowRects(shown, short), 'page')).toBe(false);
  });
});

describe('stripPlace()', () => {
  it('shares a flat strip of a folded split along its width, in the order of its groups', () => {
    const layout = {
      ...first(),
      root: split('all', 'column', [
        groupOf('page', ['page']),
        { ...split('low', 'row', [groupOf('a', ['a']), groupOf('b', ['b'])]), collapsed: true },
      ]),
    };
    const at = fit(1001, 800);
    const rects = windowRects(layout, at);
    const strip = must(stripHolding(layout, rects, 'b'));
    expect(strip).toMatchObject({ id: 'low', upright: false });
    expect([stripPlace(layout, strip, 'a'), stripPlace(layout, strip, 'b')]).toEqual([
      { ...strip.rect, w: 501 },
      { ...strip.rect, x: 501, w: 500 },
    ]);
    expect(foldedIn(layout, rects, 'page')).toBe(false);
  });
});
