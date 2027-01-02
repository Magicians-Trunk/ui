import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import type { Component } from 'vue';
import { opensLater } from './menu-items.ts';
import { STRETCH } from './menu-stretches.ts';
import MagiciansContextMenu from './MagiciansContextMenu.vue';
import MagiciansDropdownMenu from './MagiciansDropdownMenu.vue';
import { mountInApp } from '../../test/in-app.ts';

const REASON = 'Select two or more items in the binder to merge them.';
const ITEMS = [
  [
    { label: 'Open', description: 'In a tab of its own' },
    { label: 'Merge', disabled: true, description: REASON },
  ],
];

/**
 * Moves the faked clock on 100 ms, which runs the menu's own timers and the work they start. A
 * context menu follows its pointer every frame, so its timers never run out.
 */
async function runTimers() {
  await vi.advanceTimersByTimeAsync(100);
}
/** Fakes the timers once the component is mounted, as the mount runs on real ones. */
function fakeTimers() {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
}
afterEach(() => {
  vi.useRealTimers();
});

const item = (label: string) =>
  [...document.body.querySelectorAll<HTMLElement>('[role=menuitem]')].find((shown) =>
    shown.textContent?.includes(label),
  )!;

/** Says the off item draws its label alone, its reason its tooltip, and the other its note. */
function drawnWithoutReasons() {
  const merge = item('Merge');
  expect(merge.textContent).toBe('Merge');
  expect(merge.getAttribute('title')).toBe(REASON);
  expect(merge.getAttribute('aria-description')).toBe(REASON);
  expect(merge.querySelector('[data-slot=itemDescription]')).toBeNull();
  expect(item('Open').querySelector('[data-slot=itemDescription]')?.textContent).toBe(
    'In a tab of its own',
  );
}

describe('MagiciansDropdownMenu', () => {
  it('opens on the trigger it is given, and draws no reason under an off item', async () => {
    const page = await mountInApp(MagiciansDropdownMenu, {
      props: { items: ITEMS, defaultOpen: true },
      slots: { default: () => h('button', { 'data-testid': 'more' }, 'More') },
    });
    fakeTimers();
    await runTimers();
    expect(document.body.querySelector('[data-testid=more]')).not.toBeNull();
    drawnWithoutReasons();
    page.unmount();
  });

  it('makes a submenu made later as the person opens the menu over it', async () => {
    const made: string[] = [];
    const folder = (name: string, depth: number): object =>
      opensLater({ label: name, title: `Opens ${name}` }, () => {
        made.push(name);
        return [[folder(`${name}.${depth}`, depth + 1)]];
      });
    const page = await mountInApp(MagiciansDropdownMenu, {
      props: { items: [[folder('Draft', 1)]] },
      slots: { default: () => h('button', { 'data-testid': 'more' }, 'More') },
    });
    expect(made).toEqual([]);
    fakeTimers();
    const more = document.body.querySelector<HTMLElement>('[data-testid=more]')!;
    more.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await runTimers();
    expect(made).toEqual(['Draft']);
    item('Draft').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await runTimers();
    expect(item('Draft.1').querySelector('[title]')!.getAttribute('title')).toBe('Opens Draft.1');
    expect(made).toEqual(['Draft', 'Draft.1']);
    page.unmount();
  });
});

describe('MagiciansContextMenu', () => {
  it('opens where its area is right-clicked, and draws no reason under an off item', async () => {
    const page = await mountInApp(MagiciansContextMenu, {
      props: { items: ITEMS },
      slots: { default: () => h('div', { 'data-testid': 'area' }, 'Area') },
    });
    fakeTimers();
    const area = document.body.querySelector<HTMLElement>('[data-testid=area]')!;
    expect(area.textContent).toBe('Area');
    area.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 4, clientY: 4 }),
    );
    await runTimers();
    drawnWithoutReasons();
    page.unmount();
  });
});

const MOVES = 'Moves the document to another folder';
const WITH_SUBMENUS = [
  { label: 'Open', title: 'Opens the document' },
  { label: 'Move to', title: MOVES, children: [{ label: 'Drafts' }] },
  { label: 'Copy to', title: MOVES, slot: 'copy', children: [{ label: 'Research' }] },
  { label: 'Share', children: [{ label: 'Mail' }] },
  { label: 'Style', title: REASON, 'aria-disabled': true, children: [{ label: 'Body' }] },
];

/** Each menu with a tooltip group around what opens it, and what opens it. */
const MENUS = [
  ['MagiciansDropdownMenu', MagiciansDropdownMenu],
  ['MagiciansContextMenu', MagiciansContextMenu],
] as const;

async function openIn(
  menu: Component,
  props: Record<string, unknown>,
  slots: Record<string, (scope: { item: { label: string } }) => unknown> = {},
  marks: { around?: string; own?: string } = {},
) {
  const page = await mountInApp(
    defineComponent({
      setup: () => () =>
        h('section', { 'data-tooltip-group': marks.around }, [
          h('p', 'Before'),
          h(menu, props, {
            default: () => h('button', { id: 'opener', 'data-tooltip-group': marks.own }, 'More'),
            ...slots,
          }),
        ]),
    }),
  );
  fakeTimers();
  const opener = document.querySelector<HTMLElement>('#opener')!;
  const at = { bubbles: true, cancelable: true, clientX: 4, clientY: 4 };
  opener.dispatchEvent(
    menu === MagiciansContextMenu
      ? new MouseEvent('contextmenu', at)
      : new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
  );
  await runTimers();
  return page;
}

/** The group whose mark each open menu carries. */
const groups = () =>
  [...document.querySelectorAll<HTMLElement>('[role=menu]')].map(
    (each) => each.dataset.tooltipGroup,
  );

describe.each(MENUS)('%s, for an item with a check', (_name, menu) => {
  it('gives it its title, on its label', async () => {
    const adds = 'Adds History to this group';
    const page = await openIn(menu, {
      items: [{ label: 'History', title: adds, type: 'checkbox', checked: true }],
    });
    const history = document.querySelector<HTMLElement>('[role=menuitemcheckbox]')!;
    expect(history.textContent).toBe('History');
    expect(history.querySelector('[title]')?.getAttribute('title')).toBe(adds);
    page.unmount();
  });
});

describe.each(MENUS)('%s, for an item that opens a submenu', (_name, menu) => {
  it('gives it its title, on its label', async () => {
    const page = await openIn(menu, { items: WITH_SUBMENUS });
    const titled = (label: string) => item(label).querySelector('[title]');
    for (const label of ['Move to', 'Copy to']) {
      expect(item(label).textContent).toBe(label);
      expect(titled(label)?.getAttribute('title')).toBe(MOVES);
    }
    expect(titled('Share')).toBeNull();
    expect(item('Share').textContent).toBe('Share');
    expect(item('Open').title).toBe('Opens the document');
    expect(titled('Open')).toBeNull();
    page.unmount();
  });

  it('gives the reason of one that cannot be used to the keys too, and keeps its submenu closed', async () => {
    const page = await openIn(menu, { items: WITH_SUBMENUS });
    const style = item('Style');
    expect(style.title).toBe(REASON);
    expect(style.getAttribute('aria-disabled')).toBe('true');
    expect(style.getAttribute('aria-description')).toBe(REASON);
    const press = async (key: string) => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await runTimers();
    };
    item('Share').focus();
    await runTimers();
    await press('ArrowDown');
    expect(document.activeElement).toBe(style);
    await press('ArrowRight');
    expect(document.querySelectorAll('[role=menu]')).toHaveLength(1);
    page.unmount();
  });

  it("reads a label key that is a path, as Nuxt UI's own labels do", async () => {
    const page = await openIn(menu, {
      labelKey: 'meta.name',
      items: [
        { meta: { name: 'Move to' }, title: MOVES, children: [{ meta: { name: 'Drafts' } }] },
      ],
    });
    expect(item('Move to').querySelector('[title]')?.textContent).toBe('Move to');
    page.unmount();
  });

  it("keeps the app's own label, with the title round it, and the app's own label key", async () => {
    const page = await openIn(
      menu,
      {
        labelKey: 'name',
        items: [
          { name: 'Move to', title: MOVES, children: [{ name: 'Drafts' }] },
          { name: 'Copy to', title: MOVES, slot: 'copy', children: [{ name: 'Research' }] },
          { name: 'Delete' },
        ],
      },
      { 'copy-label': () => h('b', 'Copy it to') },
    );
    expect(item('Move to').querySelector('[title]')?.textContent).toBe('Move to');
    expect(item('Copy it to').querySelector(`[title="${MOVES}"] b`)).not.toBeNull();
    expect(item('Delete').textContent).toBe('Delete');
    page.unmount();
  });

  it('carries the mark of the group that it opens from, in its submenus too', async () => {
    const page = await openIn(menu, { items: WITH_SUBMENUS }, {}, { around: 'list' });
    item('Copy to').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    await runTimers();
    expect(groups()).toEqual(['list', 'list']);
    page.unmount();
  });

  it('takes the mark of what opens it, and none where there is none', async () => {
    const own = await openIn(menu, { items: ITEMS }, {}, { around: 'list', own: 'row' });
    expect(groups()).toEqual(['row']);
    own.unmount();
    vi.useRealTimers();
    const none = await openIn(menu, { items: ITEMS });
    expect(groups()).toEqual([undefined]);
    none.unmount();
  });
});

/** How many items a menu's one submenu draws. */
const drawn = () => document.querySelectorAll('[role=menuitem]').length - 1;
const press = (key: string, on: Element) =>
  on.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

describe.each(MENUS)('%s, in a narrow window', (name, menu) => {
  it('is no wider than the room beside what opens it, and nor is its submenu', async () => {
    const page = await openIn(menu, { items: WITH_SUBMENUS });
    press('ArrowRight', item('Move to'));
    await runTimers();
    const kind = name === 'MagiciansContextMenu' ? 'context' : 'dropdown';
    const open = [...document.body.querySelectorAll('[role=menu]')];
    expect(open).toHaveLength(2);
    for (const each of open) {
      expect([...each.classList]).toContain(`max-w-(--reka-${kind}-menu-content-available-width)`);
    }
    page.unmount();
  });
});

describe.each(MENUS)('%s, with a long submenu', (_name, menu) => {
  it('draws one stretch as it opens, the next near its end, and starts again', async () => {
    const count = STRETCH * 2 + 1;
    const many = Array.from({ length: count }, (_, at) => ({ label: `Item ${at}` }));
    const page = await openIn(menu, {
      items: [[opensLater({ label: 'Draft', title: 'Opens Draft' }, () => [many])]],
    });
    press('ArrowRight', item('Draft'));
    await runTimers();
    expect(drawn()).toBe(STRETCH);
    item('Item 1').focus();
    await runTimers();
    expect(drawn()).toBe(STRETCH);
    item(`Item ${STRETCH - 1}`).focus();
    await runTimers();
    expect(drawn()).toBe(STRETCH * 2);
    const list = item('Item 1').closest('[data-slot=viewport]')!;
    const scrolledTo = (top: number) =>
      Object.defineProperties(list, {
        scrollHeight: { configurable: true, value: 1000 },
        clientHeight: { configurable: true, value: 100 },
        scrollTop: { configurable: true, value: top },
      }).dispatchEvent(new Event('scroll'));
    scrolledTo(300);
    await runTimers();
    expect(drawn()).toBe(STRETCH * 2);
    scrolledTo(850);
    await runTimers();
    expect(drawn()).toBe(count);
    press('ArrowLeft', item('Item 1'));
    await runTimers();
    press('ArrowRight', item('Draft'));
    await runTimers();
    expect(drawn()).toBe(STRETCH);
    page.unmount();
  });
});
