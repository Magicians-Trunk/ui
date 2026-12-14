// @vitest-environment node
import { describe, expect, it } from 'vite-plus/test';
import { computeRects } from '../../app/windowing/layout-rects.ts';
import { pixels } from '../../app/windowing/sizes.ts';
import type { LayoutNode } from '../../app/windowing/layout.ts';
import {
  drawnAt,
  edgeName,
  groupOf,
  narrowPlaces,
  paneId,
  sideOf,
} from '../../app/windowing/split-window.ts';
import { first, group, split, withBottom } from './split-app.ts';

const box = { x: 0, y: 0, w: 1200, h: 800 };

describe('groupOf()', () => {
  it('finds the group a panel is in, and nothing for one that is not in the window', () => {
    expect(groupOf(first(), 'b')?.id).toBe('right');
    expect(groupOf(first(), 'nowhere')).toBeUndefined();
  });
});

describe('sideOf()', () => {
  it('gives each group the edge of the window nearest it, as the kept group sees it', () => {
    const layout = {
      ...first(),
      root: split('all', 'column', [
        group('over', ['o']),
        split('row', 'row', [
          group('left', ['tree']),
          group('page', ['page']),
          group('right', ['a']),
        ]),
        group('under', ['u']),
      ]),
    };
    const rects = computeRects(layout, box);
    expect(
      ['left', 'right', 'over', 'under'].map((id) => sideOf(layout, rects, id, 'page')),
    ).toEqual(['left', 'right', 'top', 'bottom']);
  });

  it('reads a group inside a folded split at the strip of that split', () => {
    const layout = {
      ...first(),
      root: split('all', 'row', [
        group('page', ['page']),
        { ...split('side', 'column', [group('top', ['t']), group('low', ['l'])]), collapsed: true },
      ]),
    };
    const rects = computeRects(layout, box);
    expect(drawnAt(layout, rects, 'low')).toEqual(rects.nodes.side);
    expect(sideOf(layout, rects, 'low', 'page')).toBe('right');
  });

  it('refuses a group the layout does not hold, which is a mistake', () => {
    expect(() => sideOf(first(), computeRects(first(), box), 'nowhere', 'page')).toThrow(
      'No node nowhere',
    );
  });
});

describe('narrowPlaces()', () => {
  it('gives the kept group what the strips on every edge leave', () => {
    const places = narrowPlaces(
      [
        { id: 'tree', side: 'left' },
        { id: 'outline', side: 'left' },
        { id: 'tabs', side: 'right' },
        { id: 'over', side: 'top' },
        { id: 'under', side: 'bottom' },
      ],
      { x: 0, y: 0, w: 800, h: 600 },
      pixels().row,
    );
    expect(places).toEqual({
      keep: { x: 72, y: 36, w: 692, h: 528 },
      strips: {
        tree: { x: 0, y: 0, w: 36, h: 600 },
        outline: { x: 36, y: 0, w: 36, h: 600 },
        tabs: { x: 764, y: 0, w: 36, h: 600 },
        over: { x: 72, y: 0, w: 692, h: 36 },
        under: { x: 72, y: 564, w: 692, h: 36 },
      },
    });
    expect(narrowPlaces([], { x: 0, y: 0, w: 30, h: 20 }, 36).keep).toEqual({
      x: 0,
      y: 0,
      w: 30,
      h: 20,
    });
  });
});

const nameOf = (node: LayoutNode) => ({ name: node.id.toUpperCase(), said: node.id });

describe('edgeName()', () => {
  it('names an edge beside the kept group for the other side, and any other for both', () => {
    const layout = withBottom();
    const [left, under] = computeRects(layout, box).gutters;
    expect(edgeName(layout, left!, 'page', nameOf)).toEqual({
      label: 'LEFT width',
      resizes: 'left',
      controls: paneId('left'),
      folds: 'left',
    });
    expect(edgeName(layout, under!, 'page', nameOf).label).toBe('UNDER height');
    expect(edgeName(layout, under!, 'tree-nowhere', nameOf)).toEqual({
      label: 'Sash between PAGE and UNDER',
      resizes: 'page and under',
      controls: paneId('page'),
      folds: 'page',
    });
  });

  it('refuses an edge of a split the layout does not hold, which is a mistake', () => {
    expect(() =>
      edgeName(first(), { splitId: 'left', index: 0, dir: 'row' }, 'page', nameOf),
    ).toThrow('No split left');
  });
});
