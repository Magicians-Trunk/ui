import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import MagiciansItemTree from './MagiciansItemTree.vue';
import { clearNuxtState } from '#imports';

interface Item {
  id: string;
  title: string;
  children: Item[];
}
const item = (id: string, children: Item[] = []): Item => ({ id, title: `Title ${id}`, children });
const ITEMS = [item('a', [item('a/1', [item('a/1/x')]), item('a/2')]), item('b')];

const mounted: { unmount: () => void }[] = [];
afterEach(() => {
  for (const page of mounted.splice(0)) {
    page.unmount();
  }
  clearNuxtState();
});

async function shown(
  props: Partial<{ items: Item[]; chosen: string; iconOf: (of: Item) => string }> = {},
  plain = false,
) {
  const tree = await mountSuspended(MagiciansItemTree<Item>, {
    props: {
      items: ITEMS,
      foldsKey: 'items',
      openDepth: 1,
      nameOf: ({ title }: Item) => title,
      iconOf: ({ children }: Item, open: boolean) =>
        children.length > 0 && open ? 'i-lucide-folder-open' : 'i-lucide-file',
      foldSays: ({ title }: Item, open: boolean) => `${open ? 'Folds' : 'Opens'} ${title}`,
      ...(plain
        ? {}
        : {
            describe: ({ id }: Item) => (id === 'b' ? 'New' : undefined),
            explain: ({ id }: Item) => (id === 'b' ? 'It is new' : undefined),
          }),
      ...props,
    },
    slots: { marks: ({ item: { id } }: { item: Item }) => (id === 'b' ? 'mark' : '') },
    attachTo: document.body,
  });
  mounted.push(tree);
  const rows = () => tree.findAll('[role=treeitem]');
  return {
    tree,
    ids: () => tree.findAll('[data-item]').map((row) => row.attributes('data-item')),
    stops: () =>
      rows()
        .filter((row) => row.attributes('tabindex') === '0')
        .map((row) => row.get('[data-item]').attributes('data-item')),
    focused: () =>
      document.activeElement?.querySelector<HTMLElement>(':scope > [data-item]')?.dataset.item,
    press: async (key: string) => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await nextTick();
      await nextTick();
    },
  };
}

describe('MagiciansItemTree', () => {
  it('shows each item by its name and icon, with its mark, and folds by its button', async () => {
    const { tree, ids } = await shown();
    expect(ids()).toEqual(['a', 'a/1', 'a/2', 'b']);
    expect(tree.get('[data-item=b]').text()).toBe('Title bmark');
    expect(tree.get('[data-item=b] [data-choose-item]').attributes()).toMatchObject({
      title: 'It is new',
      'data-tooltip': 'always',
    });
    expect(tree.get('[data-item=a] [data-choose-item]').attributes()).toMatchObject({
      title: 'Title a',
      'data-tooltip': 'name',
    });
    expect(tree.get('[data-item=a] [data-fold]').attributes('title')).toBe('Folds Title a');
    await tree.get('[data-item=a] [data-fold]').trigger('click');
    expect(ids()).toEqual(['a', 'b']);
    expect(tree.get('[data-item=a] [data-fold]').attributes('title')).toBe('Opens Title a');
  });

  it('is one stop for the Tab key, whose keys pass a row by, and Return chooses it', async () => {
    const { tree, stops, focused, press } = await shown({}, true);
    expect(stops()).toEqual(['a']);
    tree.get<HTMLElement>('[role=treeitem]').element.focus();
    await press('ArrowDown');
    expect(focused()).toBe('a/1');
    expect(stops()).toEqual(['a/1']);
    expect(tree.emitted('choose')).toBeUndefined();
    await press('Enter');
    expect(tree.emitted('choose')).toEqual([[ITEMS[0]!.children[0]]]);
    await press('End');
    expect(focused()).toBe('b');
    await press('ArrowDown');
    expect(focused()).toBe('b');
  });

  it('goes to the row whose name starts with the letters typed', async () => {
    const { tree, focused, press } = await shown();
    tree.get<HTMLElement>('[role=treeitem]').element.focus();
    for (const key of 'title b') {
      await press(key);
    }
    expect(focused()).toBe('b');
    expect(tree.emitted('choose')).toBeUndefined();
  });

  it('chooses a row with a click, puts the keys on it, and stops at the chosen one', async () => {
    const { tree, stops, focused } = await shown({ chosen: 'a/2' });
    expect(stops()).toEqual(['a/2']);
    expect(tree.get('[aria-selected=true] > [data-item]').attributes('data-item')).toBe('a/2');
    await tree.get('[data-item=b] [data-choose-item]').trigger('click');
    await nextTick();
    expect(focused()).toBe('b');
    expect(tree.emitted('choose')).toEqual([[ITEMS[1]]]);
  });

  it('keeps the focus where it is while the pointer is down on a row', async () => {
    const { tree } = await shown();
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    tree.get('[data-item=b] [data-choose-item]').element.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
  });

  it('draws only the rows that a choice marks and lets go, in a tree of 1,000 items', async () => {
    const items = Array.from({ length: 1000 }, (_, at) => item(String(at)));
    const iconOf = vi.fn<(of: Item) => string>(() => 'i-lucide-file');
    const { tree, press } = await shown({ items, iconOf, chosen: '1' });
    const drawn = () => new Set(iconOf.mock.calls.splice(0).map(([{ id }]) => id));
    expect(drawn().size).toBe(1000);
    await tree.setProps({ chosen: '2' });
    expect(drawn()).toEqual(new Set(['1', '2']));
    tree.get<HTMLElement>('[role=treeitem]').element.focus();
    await press('ArrowDown');
    expect(drawn().size).toBeLessThanOrEqual(2);
  });

  it('leaves the keys alone where a choice takes the tree away', async () => {
    const { tree } = await shown();
    tree.get<HTMLElement>('[data-item=b] [data-choose-item]').element.click();
    mounted.splice(0).forEach((page) => page.unmount());
    await nextTick();
    expect(document.activeElement).toBe(document.body);
  });

  it('has no stop with no items', async () => {
    const { stops } = await shown({ items: [] });
    expect(stops()).toEqual([]);
  });
});
