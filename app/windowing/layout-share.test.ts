import { describe, expect, it } from 'vitest';
import { createLayout } from './layout.ts';
import type { Layout } from './layout.ts';
import { collapse } from './layout-fold.ts';
import { computeRects } from './layout-rects.ts';
import { addWithShare } from './layout-share.ts';
import { groupOf } from './split-window.ts';

/** Each part of the window's split, as its share of the room in hundredths. */
function shares({ root }: Layout): number[] {
  const sizes = root.type === 'split' ? root.sizes : [];
  const whole = sizes.reduce((sum, size) => sum + size, 0);
  return sizes.map((size) => Math.round((size / whole) * 100));
}

describe('addWithShare()', () => {
  it('gives an edge its share of the window, and keeps the rest in proportion', () => {
    const pair = addWithShare(
      createLayout(['a']),
      'b',
      { kind: 'split', groupId: 'g1', side: 'right' },
      0.25,
    );
    expect(shares(pair)).toEqual([75, 25]);
    const three = addWithShare(pair, 'c', { kind: 'edge', side: 'left' }, 0.2);
    expect(groupOf(three, 'c')!.panels).toEqual(['c']);
    expect(shares(three)).toEqual([20, 60, 20]);
  });

  it('gives a side of a group its share of that group alone', () => {
    const pair = addWithShare(createLayout(['a']), 'b', { kind: 'edge', side: 'right' }, 0.5);
    const beside = { kind: 'split', groupId: groupOf(pair, 'b')!.id, side: 'left' } as const;
    expect(shares(addWithShare(pair, 'c', beside, 0.4))).toEqual([50, 20, 30]);
  });

  it('gives the same share beside a folded part, as its apps name no group that grows', () => {
    const pair = addWithShare(createLayout(['a']), 'b', { kind: 'edge', side: 'right' }, 0.5);
    const folded = collapse(pair, groupOf(pair, 'b')!.id);
    const shown = addWithShare(folded, 'c', { kind: 'split', groupId: 'g1', side: 'left' }, 0.3);
    const box = { x: 0, y: 0, w: 1200, h: 800 };
    const { nodes } = computeRects(shown, box);
    const [a, c] = ['a', 'c'].map((panel) => nodes[groupOf(shown, panel)!.id]!.w);
    expect(c! / (a! + c!)).toBeCloseTo(0.3, 2);
  });

  it('gives the whole window to a panel with nothing beside it', () => {
    const alone = addWithShare(createLayout(), 'a', { kind: 'edge', side: 'left' }, 0.2);
    expect(alone.root).toMatchObject({ type: 'group', panels: ['a'] });
  });
});
