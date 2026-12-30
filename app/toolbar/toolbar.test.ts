import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import MagiciansToolButton from './MagiciansToolButton.vue';
import MagiciansToolMenu from './MagiciansToolMenu.vue';
import MagiciansToolMore from './MagiciansToolMore.vue';
import MagiciansToolToggle from './MagiciansToolToggle.vue';
import { TOOL_GAP, TOOL_ICON, TOOL_MENU_LEAST, TOOL_SIZE } from './tool-look.ts';
import { useToolsFit } from './useToolsFit.ts';
import { ICON_DISABLED_LOOK } from '../theme/disabled-look.ts';
import { remIn } from '../theme/rem.ts';

const REASON = 'Open a document first';
/** The greyed-out look of a control that the person can't use now, class by class. */
const GREYED = ICON_DISABLED_LOOK.split(' ');

describe('MagiciansToolButton', () => {
  const props = {
    icon: 'i-lucide-trash-2',
    label: 'Move to Trash',
    says: 'Moves the document to the Trash',
  };

  it('is an icon with a name and a tooltip, smaller than the symbol of a tab, and clicks', async () => {
    const button = await mountSuspended(MagiciansToolButton, { props });
    expect(button.attributes()).toMatchObject({
      'aria-label': 'Move to Trash',
      title: 'Moves the document to the Trash',
      type: 'button',
    });
    expect(button.attributes()).not.toHaveProperty('aria-disabled');
    expect(button.attributes()).not.toHaveProperty('aria-description');
    expect(button.classes()).toContain('not-aria-disabled:hover:bg-accented');
    expect(button.find('.iconify').classes()).toEqual(expect.arrayContaining(TOOL_ICON.split(' ')));
    await button.trigger('click');
    expect(button.emitted('click')).toHaveLength(1);
  });

  it('with a reason, stays in the Tab order, greys its icon, says why, and does nothing', async () => {
    const button = await mountSuspended(MagiciansToolButton, {
      props: { ...props, reason: REASON },
    });
    expect(button.attributes()).toMatchObject({
      'aria-label': 'Move to Trash',
      'aria-disabled': 'true',
      'aria-description': REASON,
      title: REASON,
    });
    expect(button.attributes()).not.toHaveProperty('disabled');
    expect(button.classes()).toEqual(expect.arrayContaining(GREYED));
    await button.trigger('click');
    expect(button.emitted('click')).toBeUndefined();
  });
});

describe('MagiciansToolToggle', () => {
  const off = { icon: 'i-lucide-map', label: 'Minimap', says: 'Shows the Minimap', on: false };
  const on = { ...off, says: 'Hides the Minimap', on: true };

  it('keeps its name while its state and its tooltip change, and clicks', async () => {
    const toggle = await mountSuspended(MagiciansToolToggle, { props: off });
    expect(toggle.attributes()).toMatchObject({
      'aria-label': 'Minimap',
      'aria-pressed': 'false',
      title: 'Shows the Minimap',
      type: 'button',
    });
    expect(toggle.classes()).toEqual(expect.arrayContaining(['text-muted', ...GREYED]));
    await toggle.trigger('click');
    expect(toggle.emitted('click')).toHaveLength(1);
    await toggle.setProps(on);
    expect(toggle.attributes()).toMatchObject({
      'aria-label': 'Minimap',
      'aria-pressed': 'true',
      title: 'Hides the Minimap',
    });
    expect(toggle.classes()).toEqual(expect.arrayContaining(['bg-primary', 'text-inverted']));
    expect(toggle.classes()).toContain('not-aria-disabled:hover:bg-primary/75');
  });

  it.each([
    ['off', off],
    ['on', on],
  ])('with a reason while %s, says why, and does nothing', async (_state, props) => {
    const toggle = await mountSuspended(MagiciansToolToggle, {
      props: { ...props, reason: REASON },
    });
    expect(toggle.attributes()).toMatchObject({
      'aria-disabled': 'true',
      'aria-description': REASON,
      'aria-pressed': String(props.on),
      title: REASON,
    });
    expect(toggle.attributes()).not.toHaveProperty('disabled');
    await toggle.trigger('click');
    expect(toggle.emitted('click')).toBeUndefined();
  });

  it.each([
    ['after its icon, with `named`', { ...off, named: true }, true],
    ['alone, with no icon', { ...off, icon: undefined }, false],
  ])('shows its name %s', async (_how, props, hasIcon) => {
    const toggle = await mountSuspended(MagiciansToolToggle, { props });
    expect(toggle.text()).toBe('Minimap');
    expect(toggle.find('.iconify').exists()).toBe(hasIcon);
    expect(toggle.attributes('aria-label')).toBe('Minimap');
  });

  it('keeps the look of an enabled one that is on while it has a reason', async () => {
    const toggle = await mountSuspended(MagiciansToolToggle, { props: on });
    const enabled = toggle.classes();
    await toggle.setProps({ reason: REASON });
    expect(toggle.classes()).toEqual(enabled);
    // Nothing that it draws while disabled greys it out or dims it.
    const disabled = enabled.filter((each) => each.startsWith('aria-disabled:'));
    expect(disabled).toEqual([
      'aria-disabled:cursor-not-allowed',
      'aria-disabled:[--disabled-opacity:1]',
    ]);
  });
});

describe('MagiciansToolMenu', () => {
  const props = {
    name: 'Layout',
    value: 'Side by side',
    says: 'Chooses the layout, now Side by side',
    items: [
      { label: 'Side by side', title: 'Shows two columns', type: 'checkbox' as const },
      { label: 'Inline', title: REASON, 'aria-disabled': 'true' as const },
    ],
  };
  const mountMenu = (given: Record<string, unknown> = {}) =>
    mountSuspended(MagiciansToolMenu, {
      attachTo: document.body,
      props: { ...props, ...given },
      attrs: { 'data-testid': 'layout' },
    });
  const openOf = (menu: Awaited<ReturnType<typeof mountMenu>>) =>
    menu.findComponent({ name: 'UDropdownMenu' }).props('open');

  it('shows its value alone, and has its name in its accessible name', async () => {
    const menu = await mountMenu();
    const button = menu.get('button');
    expect(button.text()).toBe('Side by side');
    expect(button.attributes()).toMatchObject({
      'aria-label': 'Layout, Side by side',
      title: 'Chooses the layout, now Side by side',
      'data-testid': 'layout',
    });
    expect(button.attributes()).not.toHaveProperty('aria-disabled');
    expect(menu.attributes('style')).toContain(`min-width: ${TOOL_MENU_LEAST}rem`);
    menu.unmount();
  });

  it('opens its choices, each with its tooltip', async () => {
    const menu = await mountMenu();
    const dropdown = menu.findComponent({ name: 'UDropdownMenu' });
    expect(dropdown.props('content')).toMatchObject({ align: 'start' });
    dropdown.vm.$emit('update:open', true);
    await nextTick();
    expect(openOf(menu)).toBe(true);
    expect(menu.emitted('update:open')).toEqual([[true]]);
    const said = [...document.querySelectorAll('[role=menu] [title]')];
    expect(said.map((each) => [each.textContent, each.getAttribute('title')])).toEqual(
      expect.arrayContaining([
        ['Side by side', 'Shows two columns'],
        ['Inline', REASON],
      ]),
    );
    menu.unmount();
  });

  it('with a reason, stays in the Tab order, says why, and opens nothing', async () => {
    const menu = await mountMenu({ reason: REASON });
    const button = menu.get('button');
    expect(button.attributes()).toMatchObject({
      'aria-disabled': 'true',
      'aria-description': REASON,
      title: REASON,
    });
    expect(button.attributes()).not.toHaveProperty('disabled');
    menu.findComponent({ name: 'UDropdownMenu' }).vm.$emit('update:open', true);
    await nextTick();
    expect(openOf(menu)).toBe(false);
    menu.unmount();
  });

  it('is as wide as its value where its values are short, and shares a narrow bar evenly', async () => {
    const menu = await mountMenu();
    expect(menu.classes()).toContain('before:w-40');
    await menu.setProps({ short: true, least: 2 });
    expect(menu.classes()).not.toContain('before:w-40');
    expect(menu.classes()).toEqual(expect.arrayContaining(['max-w-max', 'flex-1']));
    expect(menu.attributes('style')).toContain('min-width: 2rem');
    await menu.setProps({ least: '30%' });
    expect(menu.attributes('style')).toContain('min-width: 30%');
    menu.unmount();
  });
});

describe('MagiciansToolMore', () => {
  it('lists its items at the end of the bar, each with its tooltip, and takes the attributes', async () => {
    const items = [
      { label: 'Bold', title: 'Makes the text bold', type: 'checkbox' as const, checked: true },
      { label: 'Link', title: REASON, 'aria-disabled': 'true' as const },
    ];
    const more = await mountSuspended(MagiciansToolMore, {
      attachTo: document.body,
      props: { items },
      attrs: { tabindex: -1 },
    });
    const button = more.find('button');
    expect(button.attributes()).toMatchObject({
      'aria-label': 'More',
      title: 'Lists the controls that the bar has no room for',
      tabindex: '-1',
    });
    const menu = more.findComponent({ name: 'UDropdownMenu' });
    expect(menu.props('content')).toMatchObject({ align: 'end' });
    menu.vm.$emit('update:open', true);
    await button.trigger('keydown', { key: 'Enter' });
    await nextTick();
    const said = [...document.querySelectorAll('[role=menu] [title]')];
    expect(said.map((each) => [each.textContent, each.getAttribute('title')])).toEqual(
      expect.arrayContaining([
        ['Bold', 'Makes the text bold'],
        ['Link', REASON],
      ]),
    );
    more.unmount();
  });
});

describe('useToolsFit', () => {
  /** The least that the rest of the bar takes, in rem. */
  const OTHERS = 8;
  const COUNT = 7;
  /** The least width of a menu button, in rem. */
  const MENU = 3;

  /** A bar of seven tools, or of the controls given, and how many of them it shows at each width, in rem. */
  async function fitting(widths = Array<number>(COUNT).fill(TOOL_SIZE)) {
    const watchers: (() => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(told: () => void) {
          watchers.push(told);
        }
        observe() {}
        disconnect() {}
      },
    );
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    let shown!: ReturnType<typeof useToolsFit>;
    const bar = await mountSuspended(
      defineComponent({
        setup() {
          const strip = ref<HTMLElement | null>(null);
          shown = useToolsFit(strip, () => widths, OTHERS);
          return () => h('div', { ref: strip });
        },
      }),
      { attachTo: document.body },
    );
    onTestFinished(() => bar.unmount());
    return (rem: number) => {
      const value = rem * remIn(document);
      Object.defineProperty(bar.element, 'clientWidth', { configurable: true, value });
      watchers.at(-1)!();
      return shown.value;
    };
  }

  it('shows every tool while the row has room, and keeps the place of More where it has not', async () => {
    const shownAt = await fitting();
    const each = TOOL_SIZE + TOOL_GAP;
    expect(shownAt(OTHERS + COUNT * each)).toBe(COUNT);
    expect(shownAt(OTHERS + COUNT * each - 0.1)).toBe(COUNT - 2);
    expect(shownAt(OTHERS + 3 * each)).toBe(2);
    expect(shownAt(OTHERS + each)).toBe(0);
    expect(shownAt(OTHERS)).toBe(0);
  });

  it('counts each control by its own least width, from the start of the row', async () => {
    const shownAt = await fitting([MENU, MENU, TOOL_SIZE]);
    const [menu, more] = [MENU + TOOL_GAP, TOOL_SIZE + TOOL_GAP];
    expect(shownAt(OTHERS + 2 * menu + more)).toBe(3);
    expect(shownAt(OTHERS + 2 * menu + more - 0.1)).toBe(1);
    expect(shownAt(OTHERS + menu + more)).toBe(1);
    expect(shownAt(OTHERS + menu + more - 0.1)).toBe(0);
  });

  it('shows every tool while the page does not show the bar', async () => {
    const shownAt = await fitting();
    expect(shownAt(0)).toBe(COUNT);
  });
});
