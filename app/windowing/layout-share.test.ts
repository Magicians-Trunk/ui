import { describe, expect, it } from 'vitest';
import { createLayout } from '../../app/windowing/layout.ts';
import type { Layout } from '../../app/windowing/layout.ts';
import { addWithShare } from '../../app/windowing/layout-share.ts';
import { groupOf } from '../../app/windowing/split-window.ts';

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

  it('gives the whole window to a panel with nothing beside it', () => {
    const alone = addWithShare(createLayout(), 'a', { kind: 'edge', side: 'left' }, 0.2);
    expect(alone.root).toMatchObject({ type: 'group', panels: ['a'] });
  });
});
