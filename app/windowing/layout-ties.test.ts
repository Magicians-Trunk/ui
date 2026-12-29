/** A list tied to a group, which opens what the person chooses there whichever group is active. */
import { describe, expect, it } from 'vite-plus/test';
import { addPanel, createLayout, movePanel, removePanel } from './layout.ts';
import type { Layout } from './layout.ts';
import { LayoutShape } from './layout-check.ts';
import { dock, popOut } from './layout-popped.ts';
import { joinWindow } from './layout-popped-windows.ts';
import { groupOf } from './split-window.ts';
import { tieList, tiedGroup } from './layout-ties.ts';

/** A list beside two groups of one document each. */
function twoGroups(): Layout {
  const first = createLayout(['list', 'one']);
  const right = { kind: 'split', groupId: 'g1', side: 'right' } as const;
  return addPanel(first, 'two', right);
}
const idOf = (layout: Layout, panel: string) => groupOf(layout, panel)!.id;

describe('a list tied to a group', () => {
  it('is tied to no group at first', () => {
    expect(tiedGroup(twoGroups(), 'list')).toBeUndefined();
  });

  it('names its group, and leaves the layout before as it was', () => {
    const before = twoGroups();
    const tied = tieList(before, 'list', idOf(before, 'two'));
    expect(tiedGroup(tied, 'list')?.panels).toEqual(['two']);
    expect(tiedGroup(tied, 'other')).toBeUndefined();
    expect(before.ties).toBeUndefined();
  });

  it('follows the active group again with no group named', () => {
    const before = twoGroups();
    const tied = tieList(before, 'list', idOf(before, 'two'));
    expect(tieList(tied, 'list', undefined)).toEqual(before);
  });

  it('keeps the tie of one list as another lets go of its own', () => {
    const before = twoGroups();
    const id = idOf(before, 'two');
    const both = tieList(tieList(before, 'list', id), 'other', id);
    expect(tieList(both, 'other', undefined).ties).toEqual({ list: id });
  });

  it('stays tied as the list moves, and as the group shows another tab', () => {
    const before = twoGroups();
    const id = idOf(before, 'two');
    const tied = tieList(before, 'list', id);
    const moved = movePanel(tied, 'list', { kind: 'edge', side: 'left' });
    const shown = addPanel(moved, 'three', { kind: 'tab', groupId: id });
    expect(tiedGroup(shown, 'list')?.panels).toEqual(['two', 'three']);
  });

  it('is tied to nothing once its group has gone', () => {
    const before = twoGroups();
    const tied = tieList(before, 'list', idOf(before, 'two'));
    expect(tiedGroup(removePanel(tied, 'two'), 'list')).toBeUndefined();
  });

  it('has no tie left for a later group with the id of one that has gone', () => {
    const before = twoGroups();
    const id = idOf(before, 'two');
    const gone = removePanel(tieList(before, 'list', id), 'two');
    const again = addPanel(gone, 'three', { kind: 'split', groupId: 'g1', side: 'right' });
    groupOf(again, 'three')!.id = id;
    expect(tiedGroup(again, 'list')).toBeUndefined();
    expect(gone).not.toHaveProperty('ties');
  });

  it('has no tie as it opens again after a close', () => {
    const before = twoGroups();
    const tied = tieList(before, 'list', idOf(before, 'two'));
    const closed = removePanel(tied, 'list');
    const again = addPanel(closed, 'list', { kind: 'tab', groupId: 'g1' });
    expect(tiedGroup(again, 'list')).toBeUndefined();
  });

  it('stays tied as it goes to a window of its own, to another, and back', () => {
    const before = twoGroups();
    const id = idOf(before, 'two');
    const tied = tieList(tieList(before, 'list', id), 'one', id);
    const away = popOut(tied, 'list');
    const joined = joinWindow(away, 'one', 'list');
    const back = dock(dock(joined, 'list'), 'one');
    for (const layout of [away, joined, back]) {
      expect(layout.ties).toEqual({ list: id, one: id });
    }
  });

  it('comes back with a layout that an app kept', () => {
    const before = twoGroups();
    const tied = tieList(before, 'list', idOf(before, 'two'));
    expect(LayoutShape.parse(JSON.parse(JSON.stringify(tied)))).toEqual(tied);
  });
});
