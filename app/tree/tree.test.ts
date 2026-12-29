import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import MagiciansTree from './MagiciansTree.vue';
import MagiciansTreeFold from './MagiciansTreeFold.vue';
import { useTreeFolds } from './useTreeFolds.ts';
import { flatRows, keptRows, rowsOf } from './rows.ts';
import type { DrawnRow, Row } from './rows.ts';
import { clearNuxtState } from '#imports';

interface Item {
  id: string;
  title: string;
  children: Item[];
}
const item = (id: string, children: Item[] = []): Item => ({ id, title: `Title ${id}`, children });
const ITEMS = [item('a', [item('a1', [item('a1x')]), item('a2')]), item('b')];

/** The tree's folds, as a component's setup makes them, with what it gives back. */
const mounted: { unmount: () => void }[] = [];
async function foldsOf(key: string, options: { openDepth: number; session?: boolean }) {
  let folds!: ReturnType<typeof useTreeFolds>;
  const page = await mountSuspended(
    defineComponent({
      setup() {
        folds = useTreeFolds(key, options);
        return () => h('div');
      },
    }),
  );
  mounted.push(page);
  return { folds, page };
}

/** The ids of the rows showing, top to bottom. */
const shown = (open: (row: Row<Item>) => boolean) =>
  flatRows(rowsOf(ITEMS, open)).map(({ item: { id } }) => id);

afterEach(() => {
  for (const page of mounted.splice(0)) {
    page.unmount();
  }
  vi.unstubAllGlobals();
  sessionStorage.clear();
  clearNuxtState();
});

describe('rowsOf', () => {
  it('places each row among the rows beside it, under its parent, with what shows under an open one', () => {
    const [a, b] = rowsOf(ITEMS, ({ item: { id } }) => id === 'a');
    expect(a).toMatchObject({ depth: 0, place: 1, beside: 2 });
    expect(b!.shown).toEqual([]);
    expect(a!.shown.map((row) => [row.item.id, row.depth, row.parent])).toEqual([
      ['a1', 1, a],
      ['a2', 1, a],
    ]);
    expect(shown(() => true)).toEqual(['a', 'a1', 'a1x', 'a2', 'b']);
  });
});

/** Every row open. */
const all = () => true;

describe('keptRows', () => {
  it('is the rows of before where each shows the same', () => {
    const was = rowsOf(ITEMS, all);
    expect(keptRows(was, rowsOf([...ITEMS], all))).toBe(was);
    expect(keptRows([], [])).toEqual([]);
  });

  it('keeps each row that shows the same, under the new row of what holds it', () => {
    const was = rowsOf(ITEMS, all);
    const [a, b] = ITEMS;
    const now = keptRows(was, rowsOf([{ ...a! }, b!], all));
    expect(now[0]).not.toBe(was[0]);
    expect(now[1]).toBe(was[1]);
    expect(now[0]!.shown[0]).toBe(was[0]!.shown[0]);
    expect(now[0]!.shown.map(({ parent }) => parent)).toEqual([now[0], now[0]]);
  });

  it('makes anew a row that folds, and one whose place or number beside it changed', () => {
    const was = rowsOf(ITEMS, all);
    const folded = keptRows(
      was,
      rowsOf(ITEMS, ({ item: { id } }) => id !== 'a1'),
    );
    expect(folded[0]!.shown[0]).toMatchObject({ item: { id: 'a1' }, shown: [] });
    expect(folded[0]!.shown[1]).toBe(was[0]!.shown[1]);
    const longer = keptRows(was, rowsOf([...ITEMS, item('c')], all));
    expect(longer.map(({ place, beside }) => [place, beside])).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
    expect(longer[0]).not.toBe(was[0]);
    expect(keptRows(was, rowsOf(ITEMS.slice(0, 1), all))).toHaveLength(1);
  });
});

describe('useTreeFolds', () => {
  it('opens rows above its depth, and keeps what the person folded and opened', async () => {
    const { folds } = await foldsOf('kept', { openDepth: 1 });
    expect(shown(folds.open)).toEqual(['a', 'a1', 'a2', 'b']);
    folds.toggle({ item: ITEMS[0]!.children[0]!, depth: 1 });
    folds.toggle({ item: ITEMS[0]!, depth: 0 });
    expect(shown(folds.open)).toEqual(['a', 'b']);
    folds.unfold('a', true);
    expect(shown(folds.open)).toEqual(['a', 'a1', 'a1x', 'a2', 'b']);
  });

  it('folds or opens an item and everything in it, and leaves an item with nothing in it', async () => {
    const { folds } = await foldsOf('all', { openDepth: 0 });
    folds.foldAll({ item: ITEMS[0]! }, true);
    folds.foldAll({ item: ITEMS[1]! }, true);
    expect(shown(folds.open)).toEqual(['a', 'a1', 'a1x', 'a2', 'b']);
    folds.foldAll({ item: ITEMS[0]! }, false);
    expect(shown(folds.open)).toEqual(['a', 'b']);
  });

  it('keeps its folds in session storage, and takes them back after a reload', async () => {
    const first = await foldsOf('docs', { openDepth: 0, session: true });
    first.folds.unfold('a', true);
    await nextTick();
    expect(JSON.parse(sessionStorage.getItem('docs')!)).toEqual({ closed: [], opened: ['a'] });
    mounted.splice(0).forEach((page) => page.unmount());
    clearNuxtState();
    const again = await foldsOf('docs', { openDepth: 0, session: true });
    expect(shown(again.folds.open)).toEqual(['a', 'a1', 'a2', 'b']);
  });

  it('still folds where session storage refuses, and forgets at the reload', async () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('The storage is turned off');
      },
      setItem: () => {
        throw new Error('The storage is turned off');
      },
    });
    const { folds } = await foldsOf('off', { openDepth: 0, session: true });
    folds.unfold('a', true);
    await nextTick();
    expect(shown(folds.open)).toEqual(['a', 'a1', 'a2', 'b']);
    mounted.splice(0).forEach((page) => page.unmount());
    clearNuxtState();
    const again = await foldsOf('off', { openDepth: 0, session: true });
    expect(shown(again.folds.open)).toEqual(['a', 'b']);
  });

  it('takes nothing back from session storage that holds another shape', async () => {
    sessionStorage.setItem('odd', JSON.stringify({ closed: 1 }));
    const { folds } = await foldsOf('odd', { openDepth: 1, session: true });
    expect(shown(folds.open)).toEqual(['a', 'a1', 'a2', 'b']);
  });

  it('keeps what the page folded or opened before it was in the browser over what was saved', async () => {
    sessionStorage.setItem('mine', JSON.stringify({ closed: ['a'], opened: ['b', 'a1'] }));
    let folds!: ReturnType<typeof useTreeFolds>;
    mounted.push(
      await mountSuspended(
        defineComponent({
          setup() {
            folds = useTreeFolds('mine', { openDepth: 0, session: true });
            folds.unfold('a', true);
            folds.unfold('a1', false);
            return () => h('div');
          },
        }),
      ),
    );
    expect(shown(folds.open)).toEqual(['a', 'a1', 'a2', 'b']);
    expect(folds.open({ item: ITEMS[0]!.children[0]!, depth: 1 })).toBe(false);
  });
});

describe('MagiciansTree', () => {
  it('names and describes each row, says which is open, chosen and shown, and stops Tab on one', async () => {
    const rows = rowsOf(ITEMS, ({ item: { id } }) => id === 'a');
    const tree = await mountSuspended(MagiciansTree<Item>, {
      props: {
        rows,
        selected: ['a2'],
        showing: 'a2',
        tabStop: 'a2',
        nameOf: ({ title }: Item) => title,
        describe: ({ children }: Item) => (children.length > 0 ? 'Folder' : undefined),
        explain: ({ id }: Item) => (id === 'b' ? 'Opens what the compile writes' : undefined),
      },
      slots: { default: ({ row }: { row: Row<Item> }) => h('span', row.item.id) },
    });
    const items = tree.findAll('[role=treeitem]');
    expect(
      items.map((each) => [
        each.attributes('aria-label'),
        each.attributes('title'),
        each.attributes('aria-description'),
        each.attributes('aria-expanded'),
        each.attributes('aria-level'),
        each.attributes('aria-selected'),
        each.attributes('aria-current'),
        each.attributes('tabindex'),
      ]),
    ).toEqual([
      ['Title a', 'Title a', 'Folder', 'true', '1', 'false', undefined, '-1'],
      ['Title a1', 'Title a1', 'Folder', 'false', '2', 'false', undefined, '-1'],
      ['Title a2', 'Title a2', undefined, undefined, '2', 'true', 'true', '0'],
      [
        'Title b',
        'Opens what the compile writes',
        undefined,
        undefined,
        '1',
        'false',
        undefined,
        '-1',
      ],
    ]);
    expect(tree.findAll('[role=treeitem]').map((each) => each.attributes('data-tooltip'))).toEqual([
      'name',
      'name',
      'name',
      'always',
    ]);
    expect(tree.findAll('[role=group]')).toHaveLength(1);
    expect(tree.findAll('span').map((each) => each.text())).toEqual(['a', 'a1', 'a2', 'b']);
  });

  it('describes no row when it is given nothing to say', async () => {
    const tree = await mountSuspended(MagiciansTree<Item>, {
      props: {
        rows: rowsOf(ITEMS, () => false),
        selected: [],
        showing: undefined,
        tabStop: undefined,
        nameOf: ({ title }: Item) => title,
      },
    });
    expect(tree.find('[role=treeitem]').attributes('aria-description')).toBeUndefined();
  });
});

describe('MagiciansTree draws', () => {
  it('again only the rows whose selection, place in the window or Tab stop a change touches', async () => {
    const drawn: string[] = [];
    const tree = await mountSuspended(MagiciansTree<Item>, {
      props: {
        rows: rowsOf(ITEMS, () => true),
        selected: ['a1'],
        showing: 'a1',
        tabStop: 'a1',
        nameOf: ({ title }: Item) => title,
      },
      slots: {
        default: ({ row, selected, current }: DrawnRow<Item>) => {
          drawn.push(row.item.id);
          return h('span', `${row.item.id} ${selected} ${current}`);
        },
      },
    });
    expect(drawn).toEqual(['a', 'a1', 'a1x', 'a2', 'b']);
    drawn.length = 0;
    await tree.setProps({ selected: ['a1', 'b'] });
    expect(drawn).toEqual(['b']);
    drawn.length = 0;
    await tree.setProps({ selected: ['b'], showing: 'b', tabStop: 'b' });
    expect(drawn.toSorted()).toEqual(['a1', 'b']);
    expect(tree.findAll('span').map((each) => each.text())).toEqual([
      'a false false',
      'a1 false false',
      'a1x false false',
      'a2 false false',
      'b true true',
    ]);
    drawn.length = 0;
    await tree.setProps({ tabStop: 'a' });
    expect(drawn).toEqual([]);
    expect(tree.find('[tabindex="0"]').attributes('aria-label')).toBe('Title a');
  });
});

describe('MagiciansTreeFold', () => {
  it('folds or opens on a click, takes no focus, and keeps its room where there is nothing to fold', async () => {
    const fold = await mountSuspended(MagiciansTreeFold, {
      props: { open: true, holds: true, says: 'Folds Title a' },
    });
    const button = fold.find('button');
    expect(button.attributes()).toMatchObject({
      type: 'button',
      tabindex: '-1',
      'aria-hidden': 'true',
      title: 'Folds Title a',
    });
    expect(button.find('.rotate-90').exists()).toBe(true);
    await button.trigger('click', { altKey: true });
    expect(fold.emitted('toggle')![0]![0]).toMatchObject({ altKey: true });
    const pressed = new MouseEvent('mousedown', { cancelable: true });
    button.element.dispatchEvent(pressed);
    expect(pressed.defaultPrevented).toBe(true);
    await fold.setProps({ open: false, holds: false });
    expect(button.classes()).toContain('invisible');
    expect(button.find('.rotate-90').exists()).toBe(false);
  });
});
