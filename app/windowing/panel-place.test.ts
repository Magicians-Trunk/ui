import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';
import MagiciansPanelPlace from './MagiciansPanelPlace.vue';

const classesOf = (element: Element) => [...element.classList];
const LOOK = { header: 'look-header', body: 'look-body', footer: 'look-footer' };

/**
 * A group's place, with a header, a body and a footer of made-up contents. Each error it throws goes
 * to `thrown`, when one is given.
 */
const placeOf = (props: Record<string, unknown>, footer = true, thrown?: unknown[]) =>
  mountSuspended(MagiciansPanelPlace, {
    attachTo: document.body,
    global: thrown && { config: { errorHandler: (error) => void thrown.push(error) } },
    props: {
      id: 'tree',
      side: 'left',
      upright: true,
      place: { left: '0px', top: '0px', width: '200px', height: '600px' },
      collapsed: false,
      label: 'Tree',
      says: 'Brings back the tree',
      ui: LOOK,
      open: false,
      ...props,
    },
    slots: {
      header: ({ beside }: { beside: boolean }) =>
        h('span', `header ${beside ? 'beside' : 'over'}`),
      default: () => h('p', 'the tree'),
      ...(footer ? { footer: () => h('p', 'buttons') } : {}),
    },
  });

describe('MagiciansPanelPlace', () => {
  it('draws its group where the layout puts it, with its header, body and footer, and its strip', async () => {
    const place = await placeOf({ tooltipGroup: 'tree' });
    const section = place.find('section');
    expect(section.attributes()).toMatchObject({
      id: 'pane-tree',
      'data-collapsed': 'false',
      'data-side': 'left',
      'data-tooltip-group': 'tree',
      'data-group': 'tree',
    });
    expect(section.attributes('style')).toContain('width: 200px');
    expect(place.find('[data-slot=header]').text()).toBe('header beside');
    expect(place.find('[data-slot=body]').text()).toBe('the tree');
    expect(place.find('[data-slot=footer]').text()).toBe('buttons');
    const strip = place.find('button');
    expect(strip.attributes()).toMatchObject({
      'aria-controls': 'pane-tree',
      'aria-expanded': 'false',
    });
    expect(classesOf(strip.element)).toContain('panes-beside:hidden');
    await strip.trigger('click');
    expect(place.emitted('restore')).toHaveLength(1);
    await place.setProps({ tabs: [{ id: 'tree', title: 'Tree' }] });
    // Each tab's button says what it brings back and whether it shows, as the one button did.
    expect(place.find('[data-strip-tab=tree]').attributes()).toMatchObject({
      'aria-controls': 'pane-tree',
      'aria-expanded': 'false',
    });
    expect(place.find('[role=group]').attributes('aria-controls')).toBeUndefined();
    expect(place.find('[role=group]').attributes('aria-expanded')).toBeUndefined();
    await place.find('[data-strip-tab=tree]').trigger('click');
    expect(place.emitted('restoreTab')).toEqual([['tree']]);
    // Slid out after all, its contents go to its drawer.
    await place.setProps({ open: true });
    await flushPromises();
    expect(place.find('section [data-slot=body]').exists()).toBe(false);
    expect(document.body.querySelector('[role=dialog] [data-slot=body]')!.textContent).toBe(
      'the tree',
    );
    place.unmount();
  });

  it('keeps what it always shows on the page while it is folded', async () => {
    const place = await mountSuspended(MagiciansPanelPlace, {
      attachTo: document.body,
      props: {
        id: 'tree',
        side: 'left',
        upright: true,
        place: {},
        collapsed: true,
        label: 'Tree',
        says: 'Brings back the tree',
        ui: LOOK,
        open: false,
      },
      slots: { always: () => h('h1', 'The tree'), default: () => h('p', 'the tree') },
    });
    expect(place.find('section > h1').text()).toBe('The tree');
    expect(place.find('[data-slot=body]').isVisible()).toBe(false);
    place.unmount();
  });

  it('folds to its strip, and lies flat where it is in a column', async () => {
    const strip = { left: '0px', top: '756px', width: '800px', height: '44px' };
    const place = await placeOf(
      { side: 'bottom', upright: false, place: strip, collapsed: true },
      false,
    );
    const section = place.find('section');
    expect(section.attributes('data-collapsed')).toBe('true');
    expect(section.attributes('style')).toContain('top: 756px');
    expect(classesOf(place.find('button').element)).toContain('truncate');
    expect(classesOf(place.find('button').element)).not.toContain('[writing-mode:vertical-rl]');
    expect(classesOf(place.find('button').element)).not.toContain('panes-beside:hidden');
    expect(place.find('[data-slot=footer]').exists()).toBe(false);
    place.unmount();
  });

  it('fills a narrow window where it is to, with no strip and no drawer', async () => {
    const place = await placeOf({ fills: true, open: true });
    expect(place.find('section > button').exists()).toBe(false);
    expect(document.body.querySelector('[role=dialog]')).toBeNull();
    expect(classesOf(place.find('[data-slot=body]').element)).not.toContain(
      'max-panes-beside:hidden',
    );
    expect(place.find('[data-slot=body]').text()).toBe('the tree');
    place.unmount();
  });

  it('holds its parts inert and busy while it waits, and says why', async () => {
    const place = await placeOf({ waiting: 'Reading the project again…' });
    expect(place.find('section').attributes('title')).toBe('Reading the project again…');
    const held = place.find('[data-slot=body] > div');
    expect(held.attributes()).toMatchObject({ inert: '', 'aria-busy': 'true' });
    place.unmount();
  });

  it.each([
    ['left', 'max-w', 'max-h'],
    ['right', 'max-w', 'max-h'],
    ['top', 'max-h', 'max-w'],
    ['bottom', 'max-h', 'max-w'],
  ])(
    'leaves a strip of the window beside a drawer from the %s, by its %s, and limits no %s',
    async (side, limited, free) => {
      const place = await placeOf({ side, open: true });
      await flushPromises();
      const classes = classesOf(document.body.querySelector('[role=dialog]')!);
      const limits = classes.filter((each) => each.startsWith(`${limited}-`));
      expect(limits).toHaveLength(1);
      expect(limits[0]).toContain('calc(100%-var(--windowing-row))');
      expect(classes.filter((each) => each.includes(`${free}-`))).toEqual([]);
      place.unmount();
    },
  );

  it('limits its drawer by the edge that its menu gives, where it gives one', async () => {
    const place = await placeOf({ side: 'left', menu: { side: 'top' }, open: true });
    await flushPromises();
    const drawer = document.body.querySelector('[role=dialog]')!;
    expect(classesOf(drawer)).toContain('max-h-[calc(100%-var(--windowing-row))]');
    place.unmount();
  });

  it('slides over a narrow window as a drawer, leaving a strip of the window beside it', async () => {
    const place = await placeOf({ open: true, tooltipGroup: 'tree' });
    await flushPromises();
    const drawer = document.body.querySelector('[role=dialog]')!;
    expect(classesOf(drawer)).toContain(
      'max-w-[min(var(--container-md),calc(100%-var(--windowing-row)))]',
    );
    expect(classesOf(drawer)).not.toContain('max-w-md');
    expect(drawer.querySelector('[data-slot=header]')!.textContent).toBe('header over');
    expect(drawer.querySelector('[data-slot=footer]')!.getAttribute('data-tooltip-group')).toBe(
      'tree',
    );
    // Its contents are in the drawer only, so nothing in it is on the page twice.
    expect(place.find('section [data-slot=body]').exists()).toBe(false);
    place.unmount();
  });

  it('starts its drawer under a title bar that the window has, which stays uncovered', async () => {
    const place = await placeOf({ open: true, underTitleBar: true });
    await flushPromises();
    const drawer = document.body.querySelector('[role=dialog]')!;
    const under = 'top-(--windowing-row)';
    expect(classesOf(drawer)).toContain(under);
    expect(classesOf(document.body.querySelector('[data-slot=overlay]')!)).toContain(under);
    // A drawer from the bottom is as high as what it holds, with no top of its own.
    await place.setProps({ side: 'bottom' });
    expect(classesOf(drawer)).not.toContain(under);
    await place.setProps({ side: 'left', underTitleBar: false });
    expect(classesOf(drawer)).not.toContain(under);
    place.unmount();
  });

  it('goes by Escape, saying it has gone', async () => {
    const place = await placeOf({ open: true });
    await flushPromises();
    document.body
      .querySelector('[role=dialog]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flushPromises();
    expect(place.emitted('update:open')).toEqual([[false]]);
    place.unmount();
  });

  it('gives the focus back to its strip as it slides away, if it is to', async () => {
    for (const backToStrip of [true, false]) {
      const place = await placeOf({ open: true, backToStrip });
      await flushPromises();
      await place.setProps({ open: false });
      await flushPromises();
      const strip = place.find('section button').element;
      expect(document.activeElement === strip).toBe(backToStrip);
      place.unmount();
    }
  });

  it('gives the focus back to the first tab on a strip of tabs', async () => {
    const place = await placeOf({
      open: true,
      backToStrip: true,
      tabs: [
        { id: 'tree', title: 'Tree' },
        { id: 'list', title: 'List' },
      ],
    });
    await flushPromises();
    await place.setProps({ open: false });
    await flushPromises();
    expect(document.activeElement).toBe(place.find('[data-strip-tab=tree]').element);
    place.unmount();
  });

  it('goes with its drawer open, as its window closes, and throws nothing', async () => {
    const thrown: unknown[] = [];
    const place = await placeOf({ open: true, backToStrip: true }, true, thrown);
    await flushPromises();
    expect(document.body.querySelector('[role=dialog]')).not.toBeNull();
    place.unmount();
    expect(thrown).toEqual([]);
  });
});
