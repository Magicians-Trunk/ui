import { afterEach, describe, expect, it, onTestFinished, vi } from 'vite-plus/test';
import { computed, shallowRef } from 'vue';
import { clearNuxtState } from '#imports';
import { useTreeFolds } from '../app/composables/useTreeFolds.ts';
import { useTreeKeys } from '../app/composables/useTreeKeys.ts';
import type { TreeKeyParts } from '../app/composables/useTreeKeys.ts';
import { flatRows, rowsOf } from '../app/tree/rows.ts';
import type { Row } from '../app/tree/rows.ts';
import { treeActionOf } from '../app/tree/tree-keys.ts';

interface Item {
  id: string;
  title: string;
  children: Item[];
}
const item = (id: string, title: string, children: Item[] = []): Item => ({ id, title, children });
/** Guide holds Writing (which holds Styles) and Compiling. Questions sits beside Guide. */
const ITEMS = [
  item('guide', 'Guide', [
    item('write', 'Writing', [item('styles', 'Styles')]),
    item('compile', 'Compiling'),
  ]),
  item('faq', 'Questions'),
];

/** A key as the browser gives it to the tree. */
const key = (init: KeyboardEventInit) =>
  new KeyboardEvent('keydown', { cancelable: true, ...init });

/**
 * A tree with every section open, its keys, and what they did: where the keys went, what was
 * extended to and what was opened. The keys act on the row `on` names.
 */
function treeOf(more: Partial<TreeKeyParts<Item>> = {}) {
  clearNuxtState();
  const { open, toggle, foldAll } = useTreeFolds('keys', { openDepth: 9 });
  const rows = computed(() => flatRows(rowsOf(ITEMS, open)));
  const on = shallowRef('guide');
  const moved: string[] = [];
  const opened: string[] = [];
  const { pressed } = useTreeKeys<Item>({
    rows,
    rowAt: () => rows.value.findIndex(({ item: { id } }) => id === on.value),
    nameOf: ({ title }) => title,
    open,
    toggle,
    foldAll,
    moveTo: (row?: Row<Item>) => row && moved.push(row.item.id),
    chose: ({ item: { id } }) => opened.push(id),
    ...more,
  });
  /** Presses a key on the row `on` names, and says whether the tree took it. */
  function press(init: KeyboardEventInit) {
    const event = key(init);
    expect(pressed(event)).toBe(event.defaultPrevented);
    return event.defaultPrevented;
  }
  const shown = () => rows.value.map(({ item: { id } }) => id);
  return { on, moved, opened, pressed, press, shown };
}

/** Puts the page on a Mac, or on another system. */
const onSystem = (platform: 'MacIntel' | 'Win32') =>
  vi.spyOn(globalThis.navigator, 'platform', 'get').mockReturnValue(platform);

/**
 * A tree in a panel that scrolls, with padding above and below the tree, as a reader's panel has,
 * on the page until the test ends. The panel's content is 480 pixels tall. What each press did
 * comes back in `took`.
 */
function treeInPanel(tree: ReturnType<typeof treeOf>) {
  const panel = document.createElement('div');
  panel.style.overflowY = 'auto';
  panel.style.padding = '8px';
  Object.defineProperty(panel, 'scrollHeight', { value: 480 });
  const list = document.createElement('ul');
  list.setAttribute('role', 'tree');
  panel.append(list);
  document.body.append(panel);
  onTestFinished(() => panel.remove());
  const took: boolean[] = [];
  list.addEventListener('keydown', (event) => took.push(tree.pressed(event)));
  return { panel, list, took };
}

afterEach(() => vi.restoreAllMocks());

describe('treeActionOf', () => {
  it('gives each of the tree’s keys its action, with exactly its modifiers', () => {
    const cases: [KeyboardEventInit, string | undefined][] = [
      [{ key: 'ArrowUp' }, 'previous'],
      [{ key: 'ArrowDown' }, 'next'],
      [{ key: 'ArrowUp', shiftKey: true }, 'extend-previous'],
      [{ key: 'ArrowDown', shiftKey: true }, 'extend-next'],
      [{ key: 'ArrowUp', shiftKey: true, altKey: true }, 'extend-first'],
      [{ key: 'ArrowDown', shiftKey: true, altKey: true }, 'extend-last'],
      [{ key: 'ArrowRight' }, 'unfold'],
      [{ key: 'ArrowLeft' }, 'fold'],
      [{ key: ' ' }, 'open'],
      [{ key: 'Enter' }, 'open'],
      [{ key: 'Home', shiftKey: true }, undefined],
      [{ key: ' ', shiftKey: true }, undefined],
      [{ key: 'ArrowDown', metaKey: true }, undefined],
      [{ key: 'ArrowDown', ctrlKey: true }, undefined],
      [{ key: 'Tab' }, undefined],
    ];
    for (const platform of ['MacIntel', 'Win32'] as const) {
      onSystem(platform);
      expect(cases.map(([init]) => treeActionOf(key(init)))).toEqual(cases.map(([, does]) => does));
    }
  });

  it('goes to the first and last row with Option and Up or Down on a Mac, where Home and End only scroll, and with Home and End elsewhere', () => {
    const ends = [
      key({ key: 'ArrowUp', altKey: true }),
      key({ key: 'ArrowDown', altKey: true }),
      key({ key: 'Home' }),
      key({ key: 'End' }),
    ];
    onSystem('MacIntel');
    expect(ends.map(treeActionOf)).toEqual(['first', 'last', 'scroll-top', 'scroll-bottom']);
    onSystem('Win32');
    expect(ends.map(treeActionOf)).toEqual([undefined, undefined, 'first', 'last']);
  });

  it('folds or opens all with Option and an arrow on a Mac, and opens all beside with * elsewhere', () => {
    const OPTION_RIGHT = key({ key: 'ArrowRight', altKey: true });
    const OPTION_LEFT = key({ key: 'ArrowLeft', altKey: true });
    const STAR = key({ key: '*', shiftKey: true });
    onSystem('MacIntel');
    expect([OPTION_RIGHT, OPTION_LEFT, STAR].map(treeActionOf)).toEqual([
      'unfold-all',
      'fold-all',
      undefined,
    ]);
    onSystem('Win32');
    expect([OPTION_RIGHT, OPTION_LEFT, STAR].map(treeActionOf)).toEqual([
      undefined,
      undefined,
      'unfold-beside',
    ]);
  });
});

describe('useTreeKeys', () => {
  it.each([
    ['MacIntel', { key: 'ArrowDown', altKey: true }, { key: 'ArrowUp', altKey: true }],
    ['Win32', { key: 'End' }, { key: 'Home' }],
  ] as const)(
    'moves up and down, to the first row and the last, and nowhere past the ends, on %s',
    (platform, last, first) => {
      onSystem(platform);
      const tree = treeOf();
      tree.press({ key: 'ArrowDown' });
      tree.press({ key: 'ArrowUp' });
      tree.press(last);
      tree.on.value = 'faq';
      tree.press(first);
      tree.press({ key: 'ArrowDown' });
      expect(tree.moved).toEqual(['write', 'faq', 'guide']);
    },
  );

  it('scrolls its panel to the very top or bottom with Home or End on a Mac, and leaves the keys and the selection (L&L manual 6.3.2)', () => {
    onSystem('MacIntel');
    const extended: string[] = [];
    const tree = treeOf({ extendTo: (row) => row && extended.push(row.item.id) });
    const { panel, list, took } = treeInPanel(tree);
    const scroll = vi.spyOn(Element.prototype, 'scrollTo').mockReturnValue();
    tree.on.value = 'write';
    list.dispatchEvent(key({ key: 'End' }));
    list.dispatchEvent(key({ key: 'Home' }));
    expect(took).toEqual([true, true]);
    expect(scroll.mock.contexts).toEqual([panel, panel]);
    expect(scroll.mock.calls).toEqual([[{ top: 480 }], [{ top: 0 }]]);
    expect([...tree.moved, ...extended, ...tree.opened]).toEqual([]);
  });

  it('scrolls the page with Home on a Mac when nothing around the tree scrolls', () => {
    onSystem('MacIntel');
    const tree = treeOf();
    const { panel, list, took } = treeInPanel(tree);
    panel.style.overflowY = 'visible';
    const scroll = vi.spyOn(Element.prototype, 'scrollTo').mockReturnValue();
    list.dispatchEvent(key({ key: 'Home' }));
    expect(took).toEqual([true]);
    expect(scroll.mock.contexts).toEqual([document.scrollingElement]);
    expect(scroll.mock.calls).toEqual([[{ top: 0 }]]);
  });

  it('takes Home on a Mac and scrolls nothing when no element took the key', () => {
    onSystem('MacIntel');
    const tree = treeOf();
    const scroll = vi.spyOn(Element.prototype, 'scrollTo').mockReturnValue();
    expect(tree.press({ key: 'Home' })).toBe(true);
    expect(scroll).not.toHaveBeenCalled();
    expect(tree.moved).toEqual([]);
  });

  it('folds an open row and opens a folded one, and otherwise moves out to its parent or in to its first', () => {
    const tree = treeOf();
    tree.on.value = 'write';
    tree.press({ key: 'ArrowLeft' });
    expect(tree.shown()).toEqual(['guide', 'write', 'compile', 'faq']);
    tree.press({ key: 'ArrowRight' });
    expect(tree.shown()).toEqual(['guide', 'write', 'styles', 'compile', 'faq']);
    tree.press({ key: 'ArrowRight' });
    tree.on.value = 'styles';
    tree.press({ key: 'ArrowRight' });
    tree.press({ key: 'ArrowLeft' });
    expect(tree.moved).toEqual(['styles', 'write']);
  });

  it('folds or opens a row and everything in it with Option and an arrow on a Mac', () => {
    onSystem('MacIntel');
    const tree = treeOf();
    tree.press({ key: 'ArrowLeft', altKey: true });
    expect(tree.shown()).toEqual(['guide', 'faq']);
    tree.press({ key: 'ArrowRight', altKey: true });
    expect(tree.shown()).toEqual(['guide', 'write', 'styles', 'compile', 'faq']);
  });

  it('opens every folded folder beside the row with * off the Mac, and moves nowhere', () => {
    onSystem('Win32');
    const tree = treeOf();
    tree.press({ key: 'ArrowLeft', altKey: true });
    expect(tree.shown()).toEqual(['guide', 'write', 'styles', 'compile', 'faq']);
    tree.on.value = 'write';
    tree.press({ key: 'ArrowLeft' });
    tree.on.value = 'guide';
    tree.press({ key: 'ArrowLeft' });
    expect(tree.shown()).toEqual(['guide', 'faq']);
    expect(tree.press({ key: '*', shiftKey: true })).toBe(true);
    expect(tree.shown()).toEqual(['guide', 'write', 'compile', 'faq']);
    tree.on.value = 'compile';
    tree.press({ key: '*' });
    expect(tree.shown()).toEqual(['guide', 'write', 'styles', 'compile', 'faq']);
    expect(tree.moved).toEqual([]);
  });

  it('moves with Shift in a tree of one choice, and extends where the app takes a selection', () => {
    const single = treeOf();
    single.press({ key: 'ArrowDown', shiftKey: true });
    expect(single.moved).toEqual(['write']);
    const extended: string[] = [];
    const many = treeOf({ extendTo: (row) => row && extended.push(row.item.id) });
    many.on.value = 'write';
    many.press({ key: 'ArrowUp', shiftKey: true });
    many.press({ key: 'ArrowDown', shiftKey: true });
    many.press({ key: 'ArrowUp', shiftKey: true, altKey: true });
    many.press({ key: 'ArrowDown', shiftKey: true, altKey: true });
    expect(extended).toEqual(['guide', 'styles', 'guide', 'faq']);
    expect(many.moved).toEqual([]);
  });

  it('opens the row with Space or Return, and leaves a key it has no action for', () => {
    const tree = treeOf();
    expect(tree.press({ key: ' ' })).toBe(true);
    tree.on.value = 'faq';
    expect(tree.press({ key: 'Enter' })).toBe(true);
    expect(tree.press({ key: 'Tab' })).toBe(false);
    expect(tree.press({ key: 'ArrowDown', metaKey: true })).toBe(false);
    expect(tree.opened).toEqual(['guide', 'faq']);
  });

  it('goes to the next name that starts with the letters typed, and a space is part of a search, but no other key', () => {
    vi.useFakeTimers();
    try {
      const tree = treeOf();
      expect(tree.press({ key: 'c' })).toBe(true);
      tree.on.value = 'compile';
      expect(tree.press({ key: 'o' })).toBe(true);
      expect(tree.press({ key: ' ' })).toBe(true);
      expect(tree.opened).toEqual([]);
      vi.advanceTimersByTime(2000);
      expect(tree.press({ key: 'C' })).toBe(true);
      expect(tree.press({ key: 'x', shiftKey: true })).toBe(true);
      expect(tree.press({ key: 's', altKey: true })).toBe(false);
      expect(tree.press({ key: 'ArrowDown' })).toBe(true);
      expect(tree.moved).toEqual(['compile', 'faq']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('goes from the row with the focus where the app gives no row of its own', () => {
    const row = document.createElement('li');
    row.tabIndex = 0;
    row.innerHTML = '<div data-item="faq"></div>';
    document.body.append(row);
    try {
      row.focus();
      const tree = treeOf({ rowAt: undefined });
      tree.press({ key: 'ArrowUp' });
      expect(tree.moved).toEqual(['compile']);
    } finally {
      row.remove();
    }
  });

  it('takes the keys the app gives it in place of its own', () => {
    const tree = treeOf({
      actionOf: ({ key: pressed }) => (pressed === 'PageDown' ? 'next' : undefined),
    });
    expect(tree.press({ key: 'ArrowDown' })).toBe(false);
    expect(tree.press({ key: 'Enter' })).toBe(false);
    expect(tree.press({ key: ' ' })).toBe(false);
    expect(tree.press({ key: 'PageDown' })).toBe(true);
    expect(tree.moved).toEqual(['write']);
  });
});
