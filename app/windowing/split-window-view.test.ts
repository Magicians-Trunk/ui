import { mediaQueryList } from '@magicians/config/vitest/media-query';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, toRaw } from 'vue';
import { useSplitWindow } from './useSplitWindow.ts';
import type { SplitWindowOptions } from './useSplitWindow.ts';
import { find, removePanel } from './layout.ts';
import { groupOf } from './split-window.ts';
import type { Layout } from './layout.ts';
import { metrics, pixels } from './sizes.ts';
import { first, group, split } from '../../test/split-app.ts';

let wideNow = true;
vi.stubGlobal('matchMedia', (query: string) => mediaQueryList(query, wideNow));

/** A window of the made-up app's splits, as an app's component uses it. */
async function windowOf(
  fold = true,
  start = first(),
  options: Pick<SplitWindowOptions, 'leastTab'> = {},
) {
  const layout = ref<Layout>(start);
  let placed!: ReturnType<typeof useSplitWindow>;
  const page = await mountSuspended(
    defineComponent({
      setup() {
        placed = useSplitWindow({
          layout,
          keep: () => 'page',
          fold: () => fold,
          ...options,
        });
        return () => h('div');
      },
    }),
  );
  return { layout, placed, page };
}
function resize(width: number, height: number) {
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', height);
  globalThis.dispatchEvent(new Event('resize'));
}
const { row } = pixels();
const collapsedOf = (layout: Layout, id: string) => find(layout, id)!.node.collapsed;

afterEach(() => {
  wideNow = true;
  document.body.replaceChildren();
});

describe('useSplitWindow', () => {
  it('gives each bar of tabs the least width that the app says', async () => {
    const asked: (readonly string[])[] = [];
    const { placed } = await windowOf(true, first(), {
      leastTab: (panels) => {
        asked.push(panels);
        return metrics.maxTab;
      },
    });
    const { groups, rem } = placed.rects.value;
    const bar = groups.find(({ id }) => id === 'right')!;
    expect(bar.tabs[0]!.rect.w).toBe(metrics.maxTab * rem);
    expect(asked).toContainEqual(bar.tabs.map(({ panel }) => panel));
  });

  it("draws each group where the layout puts it, in the whole window, at the page's rem", async () => {
    const { placed, page } = await windowOf();
    resize(2560, 900);
    expect(placed.box.value).toEqual({ x: 0, y: 0, w: 2560, h: 900 });
    expect(placed.wide.value).toBe(true);
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    expect(placed.fit()).toMatchObject({ rem, keep: 'page', fold: true });
    expect(placed.room.value).toEqual({ keep: 'page', fold: true });
    expect(
      placed.groups.value.map(({ group: { id }, keep, side, folded, upright }) => [
        id,
        keep,
        side,
        folded,
        upright,
      ]),
    ).toEqual([
      ['left', false, 'left', false, true],
      ['page', true, undefined, false, true],
      ['right', false, 'right', false, true],
    ]);
    expect(placed.edges.value).toHaveLength(2);
    page.unmount();
  });

  it('gives a narrow window to the kept group, and each other group a strip on its nearest edge', async () => {
    wideNow = false;
    const stacked = {
      ...first(),
      root: split('all', 'column', [
        split('row', 'row', [
          group('left', ['tree']),
          group('page', ['page']),
          group('right', ['a']),
        ]),
        group('under', ['b']),
      ]),
    };
    const { placed, page } = await windowOf(true, stacked);
    resize(800, 600);
    expect(placed.wide.value).toBe(false);
    const byId = Object.fromEntries(placed.groups.value.map((each) => [each.group.id, each]));
    expect(byId.page!.rect).toEqual({ x: row, y: 0, w: 800 - 2 * row, h: 600 - row });
    expect(byId.left).toMatchObject({
      side: 'left',
      upright: true,
      rect: { x: 0, w: row, h: 600 },
    });
    expect(byId.right).toMatchObject({ side: 'right', rect: { x: 800 - row, w: row } });
    expect(byId.under).toMatchObject({
      side: 'bottom',
      upright: false,
      rect: { x: row, y: 600 - row, w: 800 - 2 * row, h: row },
    });
    page.unmount();
  });

  it.each([
    [true, false],
    [true, true],
    [false, false],
    [false, true],
  ])(
    'shows the kept group in a narrow window, whether groups fold to fit (%s) or it was folded (%s)',
    async (fold, folded) => {
      wideNow = false;
      const start = {
        ...first(),
        root: split('all', 'row', [
          split('side', 'column', [group('top', ['t']), group('low', ['l'])]),
          group('page', ['page'], folded),
        ]),
      };
      const { placed, page } = await windowOf(fold, start);
      resize(300, 600);
      const kept = placed.groups.value.find(({ keep }) => keep);
      expect(kept).toMatchObject({
        folded: false,
        rect: { x: 2 * row, y: 0, w: 300 - 2 * row, h: 600 },
      });
      page.unmount();
    },
  );

  it('moves an edge from where the drag started, folds and shows a group, and slides one over a narrow window', async () => {
    const { layout, placed, page } = await windowOf();
    resize(1280, 800);
    const before = placed.groups.value[0]!.rect.w;
    const edge = placed.edges.value[0];
    placed.edge.start(edge!.splitId, edge!.index);
    placed.edge.move(20);
    placed.edge.move(40);
    placed.edge.end(false);
    expect(placed.groups.value[0]!.rect.w).toBe(before + 40);
    placed.edge.by(edge!.splitId, edge!.index, -40);
    expect(placed.groups.value[0]!.rect.w).toBe(before);
    // Enter on the sash folds the group it names, and again brings it back; a double-click evens the two parts
    // beside it.
    placed.edge.fold('left');
    expect(collapsedOf(layout.value, 'left')).toBe(true);
    placed.edge.fold('left');
    expect(collapsedOf(layout.value, 'left')).toBe(false);
    const [, , last] = placed.groups.value.map(({ rect }) => rect.w);
    placed.edge.even(edge!.splitId, edge!.index);
    const [one, two, three] = placed.groups.value.map(({ rect }) => rect.w);
    // The layout draws whole pixels.
    expect(Math.abs(one! - two!)).toBeLessThanOrEqual(1);
    expect(three).toBe(last);
    const tree = placed.foldedOf(() => 'tree');
    tree.value = true;
    expect(tree.value).toBe(true);
    expect(collapsedOf(layout.value, 'left')).toBe(true);
    tree.value = false;
    expect(tree.value).toBe(false);
    // A panel in no group folds nothing.
    const gone = placed.foldedOf(() => 'nowhere');
    gone.value = true;
    expect(gone.value).toBe(false);
    // Narrow, a group slides over the page, and goes back as the window widens.
    wideNow = false;
    resize(800, 600);
    placed.showPlaced('b');
    expect(placed.over.value).toBe('right');
    expect(placed.overOf(() => 'b').value).toBe(true);
    placed.overOf(() => 'tree').value = false;
    expect(placed.over.value).toBe('right');
    placed.overOf(() => 'b').value = false;
    expect(placed.over.value).toBeUndefined();
    placed.overOf(() => 'tree').value = true;
    expect(placed.over.value).toBe('left');
    placed.overOf(() => 'nowhere').value = true;
    expect(placed.overOf(() => 'nowhere').value).toBe(false);
    placed.showPlaced('page');
    expect(placed.over.value).toBe('left');
    wideNow = true;
    resize(1280, 800);
    expect(placed.over.value).toBeUndefined();
    placed.showPlaced('a');
    expect(groupOf(toRaw(layout.value), 'a')?.active).toBe('a');
    expect(placed.over.value).toBeUndefined();
    page.unmount();
  });

  it('opens a folded group by a drag of its edge, folds it again, and puts all back when cancelled', async () => {
    const { layout, placed, page } = await windowOf();
    resize(1280, 800);
    placed.edge.fold('left');
    const folded = toRaw(layout.value);
    const edge = placed.edges.value[0]!;
    const far = pixels().least;
    // The keys pass over the folded group, so with one open side they move nothing.
    placed.edge.by(edge.splitId, edge.index, far);
    expect(collapsedOf(layout.value, 'left')).toBe(true);
    placed.edge.start(edge.splitId, edge.index);
    placed.edge.move(far);
    expect(collapsedOf(layout.value, 'left')).toBe(false);
    expect(placed.groups.value[0]!.rect.w).toBe(row + far);
    placed.edge.move(10);
    expect(collapsedOf(layout.value, 'left')).toBe(true);
    placed.edge.move(far);
    placed.edge.end(true);
    expect(toRaw(layout.value)).toEqual(folded);
    placed.edge.start(edge.splitId, edge.index);
    placed.edge.move(far);
    placed.edge.end(false);
    expect(collapsedOf(layout.value, 'left')).toBe(false);
    page.unmount();
  });

  it.each([
    ['before the first move', 0],
    ['between two moves', 1],
    ['after the last move', 2],
  ])('keeps a tab closed %s when the drag is cancelled, at the first sizes', async (_, at) => {
    const { layout, placed, page } = await windowOf();
    resize(1280, 800);
    const start = toRaw(layout.value);
    const close = () => {
      layout.value = removePanel(toRaw(layout.value), 'a');
    };
    const steps = [() => placed.edge.move(20), () => placed.edge.move(40)];
    steps.splice(at, 0, close);
    const edge = placed.edges.value[0]!;
    placed.edge.start(edge.splitId, edge.index);
    for (const step of steps) {
      step();
    }
    placed.edge.end(true);
    expect(toRaw(layout.value)).toEqual(removePanel(start, 'a'));
    page.unmount();
  });

  it("folds each group of a folded split, with its share of the split's strip, upright as it stands", async () => {
    const start = {
      ...first(),
      root: split('all', 'row', [
        group('page', ['page']),
        { ...split('side', 'column', [group('top', ['t']), group('low', ['l'])]), collapsed: true },
      ]),
    };
    const { placed, page } = await windowOf(true, start);
    resize(2560, 900);
    const strip = placed.rects.value.strips.find(({ id }) => id === 'side')!.rect;
    expect(
      placed.groups.value.map(({ group: { id }, folded, upright, rect }) => [
        id,
        folded,
        upright,
        rect,
      ]),
    ).toEqual([
      ['page', false, true, placed.rects.value.nodes.page],
      ['top', true, true, { ...strip, h: 450 }],
      ['low', true, true, { ...strip, y: 450, h: 450 }],
    ]);
    page.unmount();
  });

  it('folds nothing by itself when the app says not to', async () => {
    const { placed, page } = await windowOf(false);
    expect(placed.room.value.fold).toBe(false);
    page.unmount();
  });
});
