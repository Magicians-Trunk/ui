// @vitest-environment node
/** Who gets the room as a part of a split folds, opens, leaves, lands or comes back. */
import { describe, expect, it } from 'vite-plus/test';
import { movePanel, removePanel } from './layout.ts';
import type { DropTarget, Group, Layout, LayoutNode, Split } from './layout.ts';
import { checkLayout } from './layout-check.ts';
import { moveGroup } from './layout-commands.ts';
import { collapse, restore } from './layout-fold.ts';
import { popOut } from './layout-popped.ts';
import { joinWindow } from './layout-popped-windows.ts';
import { computeRects } from './layout-rects.ts';
import type { Fit } from './layout-rects.ts';
import { dragEdge, landedHalf, putSharesBack, resizeEdge, sharesOf } from './layout-resize.ts';
import { bringBack } from './layout-rooms.ts';
import { groupOf } from './split-window.ts';
import { pixels } from './sizes.ts';

const { gutter, least, row: strip } = pixels();
const BOX = { x: 0, y: 0, w: 1200, h: 800 };
const grows = ({ panels }: Group) => panels.some((panel) => panel.startsWith('editor'));
const fit = { grows };

const group = (id: string): Group => ({
  type: 'group',
  id,
  panels: [`${id}-panel`],
  active: `${id}-panel`,
  collapsed: false,
});
const split = (id: string, dir: Split['dir'], parts: [LayoutNode, number][]): Split => ({
  type: 'split',
  id,
  dir,
  children: parts.map(([node]) => node),
  sizes: parts.map(([, size]) => size),
  collapsed: false,
});
const drawer = () => ({ panels: [], active: null, open: false, size: 20 });
const layoutOf = (root: LayoutNode): Layout => ({
  nextId: 100,
  root,
  drawers: { left: drawer(), right: drawer(), bottom: drawer() },
  popped: [],
});
const row = (parts: Record<string, number>) =>
  layoutOf(
    split(
      'row',
      'row',
      Object.entries(parts).map(([id, size]) => [group(id), size]),
    ),
  );

/** The width of each group of a layout, by its id. */
function widths(state: Layout, by: Fit = fit): Record<string, number> {
  const { groups, strips } = computeRects(state, BOX, by);
  return Object.fromEntries([
    ...groups.map(({ id, body }) => [id, body.w]),
    ...strips.map(({ id }) => [id, strip]),
  ]);
}

/** A window of 1200 pixels with two side bars round an editor area. */
const WIDTHS = { left: 238, editor: 594, right: 356 };
const three = () => row(WIDTHS);

describe('a drag beside a folded part', () => {
  it('leaves the folded part its width, where the drag goes back before it opens', () => {
    expect(widths(three())).toEqual(WIDTHS);
    const folded = collapse(three(), 'right');
    const away = resizeEdge(folded, 'row', 0, 620, BOX, fit);
    expect(widths(away)).toEqual({ left: 858, editor: 294, right: strip });
    const back = resizeEdge(away, 'row', 0, -620, BOX, fit);
    expect(widths(restore(back, 'right'))).toEqual(WIDTHS);
  });

  it('shrinks the part as it opens, where the room is short', () => {
    const away = resizeEdge(collapse(three(), 'right'), 'row', 0, 620, BOX, fit);
    expect(widths(restore(away, 'right'))).toEqual({ left: 858, editor: least, right: 170 });
  });

  it('opens one of two folded parts at its width, while the other can give the room', () => {
    const four = row({ left: 238, editor: 388, notes: 200, right: 356 });
    const before = widths(four);
    const folded = collapse(collapse(four, 'right'), 'notes');
    const away = resizeEdge(folded, 'row', 0, 540, BOX, fit);
    const notes = restore(away, 'notes');
    expect(widths(notes).notes).toBe(before.notes);
    expect(widths(notes).left).toBe(before.left! + 540);
    expect(widths(restore(notes, 'right')).right).toBeLessThan(before.right!);
    const back = resizeEdge(away, 'row', 0, -540, BOX, fit);
    expect(widths(restore(restore(back, 'notes'), 'right'))).toEqual(before);
  });

  it('opens a part by a drag of its edge, and leaves the others their widths', () => {
    const away = resizeEdge(collapse(three(), 'right'), 'row', 0, 500, BOX, fit);
    const open = dragEdge(away, 'row', 1, -200, BOX, fit);
    expect(widths(open)).toEqual({ left: 738, editor: 414 - 200, right: strip + 200 });
  });

  it('puts back what the folded part owes, where a drag is cancelled', () => {
    const away = resizeEdge(collapse(three(), 'right'), 'row', 0, 620, BOX, fit);
    const more = resizeEdge(away, 'row', 0, -620, BOX, fit);
    expect(putSharesBack(more, sharesOf(away, 'row'))).toEqual(away);
    expect(putSharesBack(away, sharesOf(more, 'row'))).toEqual(more);
  });

  it('keeps its widths where its split goes into the one round it, and is read back', () => {
    const inner = three().root;
    const outer = split('outer', 'row', [
      [group('first'), 300],
      [
        split('column', 'column', [
          [inner, 1],
          [group('bottom'), 1],
        ]),
        894,
      ],
    ]);
    const folded = collapse(layoutOf(outer), 'right');
    const away = resizeEdge(folded, 'row', 0, 5000, BOX, fit);
    const flat = removePanel(away, 'bottom-panel');
    expect(flat.root).toMatchObject({ id: 'outer', children: [{}, {}, {}, {}] });
    for (const [id, width] of Object.entries(widths(flat))) {
      // The gutters of the split that went are among the parts of one split now.
      expect(Math.abs(width - widths(away)[id]!)).toBeLessThanOrEqual(gutter);
    }
    const open = widths(restore(flat, 'right'));
    expect(Math.abs(open.editor! - least)).toBeLessThanOrEqual(1);
    expect(checkLayout(JSON.parse(JSON.stringify(flat)))).toEqual(flat);
  });
});

/** The layout that a move of the whole group `id`, or of a new panel, to `target` makes. */
const dropped = (before: Layout, id: string, target: DropTarget, by = fit) =>
  landedHalf(moveGroup(before, id, target, grows), { before, dropped: id, target }, BOX, by);

const besideOf = (groupId: string, side: 'left' | 'right') =>
  ({ kind: 'split', groupId, side }) as const;
/** The same window with a tool under the left side bar, which a drag carries away. */
function withTool() {
  const column = split('column', 'column', [
    [group('left'), 1],
    [group('tool'), 1],
  ]);
  return layoutOf(
    split('row', 'row', [
      [column, 238],
      [group('editor'), 594],
      [group('right'), 356],
    ]),
  );
}

describe('a drop beside a group, while a side bar is folded', () => {
  it('gives a tool half of the editor area, as the picture shows', () => {
    const folded = collapse(withTool(), 'right');
    expect(widths(folded).editor).toBe(914);
    for (const side of ['left', 'right'] as const) {
      const landed = dropped(folded, 'tool', besideOf('editor', side));
      const now = widths(landed);
      expect(now).toEqual({ left: 238, editor: 454, right: strip, tool: 454 });
      // The editor area has given its room to the tool, so the side bar opens in what is left.
      expect(widths(restore(landed, 'right'))).toMatchObject({ editor: least, right: 330 });
    }
  });

  it('gives a tool half of the height above the editor, while the part below is folded', () => {
    const column = split('column', 'column', [
      [group('editor'), 500],
      [group('bottom'), 294],
    ]);
    const state = split('row', 'row', [
      [group('tool'), 238],
      [column, 956],
    ]);
    const target = { kind: 'split', groupId: 'editor', side: 'top' } as const;
    const { nodes } = computeRects(
      dropped(collapse(layoutOf(state), 'bottom'), 'tool', target),
      BOX,
      fit,
    );
    const half = (BOX.h - strip - 2 * gutter) / 2;
    expect([nodes.tool!.h, nodes.editor!.h, nodes.bottom!.h]).toEqual([half, half, strip]);
  });

  it('gives a document half of a side bar, and leaves the editor area its width', () => {
    const column = split('column', 'column', [
      [group('editor'), 1],
      [group('editor-2'), 1],
    ]);
    const before = collapse(
      layoutOf(
        split('row', 'row', [
          [group('left'), 400],
          [column, 432],
          [group('right'), 356],
        ]),
      ),
      'right',
    );
    const was = widths(before);
    const now = widths(dropped(before, 'editor-2', besideOf('left', 'left')));
    expect(now['editor-2']).toBe((was.left! - gutter) / 2);
    expect(now.left).toBe(now['editor-2']);
    expect(now.editor).toBe(was.editor);
  });

  it('gives a document half of the one group that is open', () => {
    const tools = split('column', 'column', [
      [group('left'), 1],
      [group('editor'), 1],
    ]);
    const before = collapse(
      layoutOf(
        split('row', 'row', [
          [tools, 832],
          [group('right'), 356],
        ]),
      ),
      'right',
    );
    const now = widths(dropped(before, 'editor', besideOf('left', 'right')));
    expect(Math.abs(now.left! - now.editor!)).toBeLessThanOrEqual(1);
  });

  it('leaves the shares as they are among tabs, and in an app that names no group', () => {
    const before = collapse(withTool(), 'right');
    const target = { kind: 'tab', groupId: 'editor' } as const;
    const joined = moveGroup(before, 'tool', target, grows);
    expect(landedHalf(joined, { before, dropped: 'tool', target }, BOX, fit)).toBe(joined);
    const side = besideOf('editor', 'left');
    const next = moveGroup(before, 'tool', side);
    expect(landedHalf(next, { before, dropped: 'tool', target: side }, BOX, {})).toBe(next);
  });
});

describe('a group that leaves the window', () => {
  const AREA = { id: 'right', beside: 'editor', side: 'right' } as const;
  /** The left side bar takes its part of the gutter that goes with the group. */
  const LEFT_ALONE = 239;

  it('gives its room to the editor area, and has it again as it comes back', () => {
    const ways = {
      closed: removePanel(three(), 'right-panel', grows),
      popped: popOut(three(), 'right-panel', undefined, grows),
      joined: joinWindow(
        popOut(row({ other: 1, ...WIDTHS }), 'other-panel', undefined, grows),
        'right-panel',
        'other-panel',
        { grows },
      ),
      'moved among tabs': movePanel(
        three(),
        'right-panel',
        { kind: 'tab', groupId: 'left' },
        grows,
      ),
    };
    for (const left of Object.values(ways)) {
      const now = widths(left);
      expect(Math.abs(now.left! - LEFT_ALONE)).toBeLessThanOrEqual(1);
      expect(now.left! + now.editor!).toBe(1200 - gutter);
    }
    const back = bringBack(ways.closed, 'right-panel', AREA, grows);
    expect(widths(back)).toEqual(WIDTHS);
    expect(groupOf(back, 'right-panel')!.id).toBe('right');
  });

  it('has its room again on the left, and beside an area of more than one group', () => {
    const area = split('area', 'row', [
      [group('editor'), 297],
      [group('editor-2'), 297],
    ]);
    const state = layoutOf(
      split('column', 'column', [
        [
          split('row', 'row', [
            [group('left'), 238],
            [area, 594],
            [group('right'), 356],
          ]),
          1,
        ],
        [group('bottom'), 1],
      ]),
    );
    const before = widths(state);
    const gone = removePanel(state, 'left-panel', grows);
    const back = bringBack(
      gone,
      'left-panel',
      { id: 'left', beside: 'editor', side: 'left' },
      grows,
    );
    for (const [id, width] of Object.entries(widths(back))) {
      expect(Math.abs(width - before[id]!)).toBeLessThanOrEqual(gutter);
    }
  });

  it('first pays what a drag took from a folded part', () => {
    const away = resizeEdge(collapse(three(), 'right'), 'row', 0, 620, BOX, fit);
    const gone = removePanel(away, 'left-panel', grows);
    const open = widths(restore(gone, 'right'));
    expect(Math.abs(open.right! - WIDTHS.right)).toBeLessThanOrEqual(2);
    expect(open.editor! + open.right!).toBe(1200 - gutter);
  });

  it('takes no more than half of the editor area, where it had more than that has', () => {
    const wide = row({ left: 700, editor: 200, right: 288 });
    const gone = removePanel(wide, 'left-panel', grows);
    const narrow = resizeEdge(gone, 'row', 0, -600, BOX, fit);
    const beside = { id: 'left', beside: 'editor', side: 'left' } as const;
    const now = widths(bringBack(narrow, 'left-panel', beside, grows));
    expect(Math.abs(now.left! - now.editor!)).toBeLessThanOrEqual(1);
  });

  it('takes its room from each group by weight, where none beside it grows', () => {
    const gone = removePanel(three(), 'right-panel', grows);
    const tools = removePanel(gone, 'editor-panel', () => false);
    const back = bringBack(tools, 'right-panel', { ...AREA, beside: 'left' }, () => false);
    expect(widths(back, {}).right).toBe(Math.round(((1200 - gutter) * 356) / 1188));
  });

  it('gives its room by weight, and keeps no share, in an app that names no group', () => {
    const gone = removePanel(three(), 'right-panel');
    expect(gone.shares).toBeUndefined();
    expect(widths(gone, {}).left).toBe(342);
    expect(removePanel(row({ g5: 1, editor: 1 }), 'g5-panel', grows).shares).toBeUndefined();
  });
});
