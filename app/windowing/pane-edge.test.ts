import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansPaneEdge from './MagiciansPaneEdge.vue';
import { createLayout } from './layout.ts';
import type { Group, Layout, LayoutNode } from './layout.ts';
import { computeRects } from './layout-rects.ts';

/** A made-up app: a tree, a page with a note under it, and two tabs stacked on the right. */
const group = (id: string, panels: string[], collapsed = false): Group => ({
  type: 'group',
  id,
  panels,
  active: panels[0] ?? null,
  collapsed,
});
const split = (id: string, dir: 'row' | 'column', children: LayoutNode[]) => ({
  type: 'split' as const,
  id,
  dir,
  children,
  sizes: children.map(() => 1),
  collapsed: false,
});
const layoutOf = (treeFolded = false): Layout => ({
  nextId: 9,
  root: split('row', 'row', [
    group('tree', ['tree'], treeFolded),
    split('middle', 'column', [group('page', ['page']), group('note', ['note'])]),
    split('stack', 'column', [group('a', ['a']), group('b', ['b'])]),
  ]),
  drawers: createLayout().drawers,
  popped: [],
});
const layout = layoutOf();
/** In order: tree | middle, page / note, middle | stack, a / b. */
const { gutters } = computeRects(layout, { x: 0, y: 0, w: 1200, h: 800 });
const NAMES: Record<string, string> = { tree: 'Tree', note: 'Note', a: 'Alpha', b: 'Beta' };
function nameOf(node: LayoutNode) {
  const name = NAMES[node.id] ?? 'The stack';
  return { name, said: name === 'The stack' ? 'the stack' : name };
}

const edgeOf = (index: number, now = layout, edges = gutters) =>
  mountSuspended(MagiciansPaneEdge, {
    props: { edge: edges[index]!, layout: now, keep: 'page', nameOf },
  });

describe('MagiciansPaneEdge', () => {
  it('is named for what it resizes: the side away from the document, or both sides', async () => {
    for (const [index, label, resizes, controls] of [
      [0, 'Tree width', 'Tree', 'pane-tree'],
      [1, 'Note height', 'Note', 'pane-note'],
      [2, 'The stack width', 'the stack', 'pane-stack'],
      [3, 'Sash between Alpha and Beta', 'Alpha and Beta', 'pane-a'],
    ] as const) {
      const edge = await edgeOf(index);
      const separator = edge.find('[role=separator]');
      expect(separator.attributes()).toMatchObject({
        'aria-label': label,
        title: `Resizes ${resizes} when dragged, or with the arrow keys. Shares the room evenly on a double-click or the = key`,
      });
      expect(separator.attributes('aria-controls')).toBe(controls);
    }
  });

  it('names each edge only by the panels it resizes', async () => {
    for (const index of [0, 1, 2, 3]) {
      expect((await edgeOf(index)).html()).not.toMatch(/dock/i);
    }
  });

  it('says that a drag opens a folded panel beside it', async () => {
    const folded = layoutOf(true);
    const edges = computeRects(folded, { x: 0, y: 0, w: 1200, h: 800 }).gutters;
    const edge = await edgeOf(0, folded, edges);
    expect(edge.find('[role=separator]').attributes('title')).toContain(
      'Opens the folded panel beside it when dragged',
    );
  });

  it('says that a folded panel beside it keeps its size, where nothing can give it room', async () => {
    const folded = layoutOf(true);
    const edges = computeRects(
      folded,
      { x: 0, y: 0, w: 300, h: 800 },
      { room: { fold: false } },
    ).gutters;
    const edge = await edgeOf(0, folded, edges);
    expect(edge.find('[role=separator]').attributes()).toMatchObject({
      'aria-label': 'Tree width',
      'aria-disabled': 'true',
      title: 'A folded panel beside it keeps its size',
    });
  });

  it('passes on the drag and the keys that resize the panels', async () => {
    const side = await edgeOf(0);
    const gutter = side.findComponent({ name: 'MagiciansPanelGutter' });
    gutter.vm.$emit('start');
    gutter.vm.$emit('move', 16);
    gutter.vm.$emit('end', true);
    gutter.vm.$emit('by', -16);
    gutter.vm.$emit('fold');
    gutter.vm.$emit('even');
    expect(side.emitted()).toMatchObject({
      start: [[]],
      move: [[16]],
      end: [[true]],
      by: [[-16]],
      fold: [['tree']],
      even: [[gutters[0]!.splitId, gutters[0]!.index]],
    });
  });
});
