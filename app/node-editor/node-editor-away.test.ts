import { mountSuspended } from '@nuxt/test-utils/runtime';
import { setupVueFlow } from '@xyflow/vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, shallowRef } from 'vue';
import {
  BOX,
  REM,
  drawn,
  resizePane,
  stagedEditor,
  useStagedPages,
  viewport,
} from '../../test/staged-editor.ts';
import type { Page } from '../../test/staged-editor.ts';
import { useBoxesInView } from './box-in-view.ts';
import { FAR_ZOOM } from './stage-layout.ts';
import type { EditorNode, NodeKind, NodeSettings } from './types.ts';

const KINDS: NodeKind[] = [
  { id: 'step', label: 'Step', form: 'step', inputs: [], outputs: [], flags: false },
  { id: 'list', label: 'List', form: 'list', inputs: [], outputs: [], flags: false },
  { id: 'stage', label: 'Stage', form: 'group', inputs: [], outputs: [], flags: false },
];
const control = (name: string) => ({ type: 'Control', scope: `#/properties/${name}` });
const SETTINGS: NodeSettings = {
  schema: {
    type: 'object',
    properties: {
      salt: { title: 'Salt', type: 'boolean', default: true },
      note: { title: 'Note', type: 'string', default: '' },
      cells: { title: 'Cells', type: 'string', readOnly: true, default: 'as they stand' },
    },
  },
  uischema: {
    type: 'VerticalLayout',
    elements: [
      { type: 'Group', label: 'Dough', elements: [control('salt'), control('note')] },
      { type: 'Group', label: 'Facts', elements: [control('cells')] },
    ],
  },
  data: {},
};
const node = (id: string, more: Partial<EditorNode> = {}): EditorNode => ({
  id,
  kind: 'step',
  label: `Label ${id}`,
  bypassed: false,
  displayed: false,
  ...more,
});
const stage = (id: string, settings = SETTINGS) =>
  node(id, { kind: 'stage', nodes: [node(`${id}-box`, { settings })] });
/** A stage whose box is a list, with settings in its one row. */
const swaps = (settings: NodeSettings) =>
  node('one', {
    kind: 'stage',
    nodes: [
      node('one-box', {
        kind: 'list',
        rows: [{ id: 'oil', label: 'Oil', bypassed: false, settings }],
      }),
    ],
  });
const STAGES = [stage('one'), stage('two'), stage('three'), stage('four'), stage('five')];

/** The height that the rows of a heading draw at. */
let rowsHeight = '48px';
useStagedPages();
beforeEach(() => {
  rowsHeight = '48px';
  const real = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element) =>
    element.matches('[data-rows]')
      ? Object.assign(Object.create(null), { height: rowsHeight })
      : real(element),
  );
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

/** Lets the rows measure themselves, and then leave the page. */
async function settled() {
  await drawn();
  await drawn();
}
async function editor(props: Record<string, unknown> = {}) {
  const page = await stagedEditor({
    nodes: STAGES,
    kinds: KINDS,
    expanded: STAGES.map(({ id }) => id),
    ...props,
  });
  await settled();
  return page;
}
const box = (page: Page, id: string) => page.find(`[data-node="${id}-box"]`);
const heading = (page: Page, id: string, label: string) =>
  box(page, id)
    .findAll<HTMLElement>('[data-heading]')
    .find((each) => each.text().startsWith(label))!;
/** What holds the rows of a heading, drawn or not. */
const rows = (page: Page, id: string, label = 'Dough') =>
  heading(page, id, label).element.closest('section')!.querySelector<HTMLElement>('[data-rows]')!;
const count = (page: Page, id: string, label = 'Dough') =>
  heading(page, id, label).element.closest('section')!.querySelectorAll('[data-row]').length;
async function goTo(page: Page, name: string) {
  const step = page
    .find('nav')
    .findAll('button')
    .find((each) => each.text().endsWith(name))!;
  await step.trigger('click');
  await settled();
}
const press = (target: Element, type: string) =>
  target.dispatchEvent(new PointerEvent(type, { bubbles: true }));
async function open(page: Page, id: string, label = 'Dough') {
  await heading(page, id, label).trigger('click');
  await settled();
}

describe('the rows of a box that the person can not see', () => {
  it('leave the page zoomed out, at the height they had, and come back', async () => {
    const page = await editor();
    await goTo(page, 'Label one');
    await open(page, 'one');
    expect(count(page, 'one')).toBe(2);
    expect(rows(page, 'one').style.height).toBe('');
    await goTo(page, 'Everything');
    expect(viewport(page).zoom).toBeLessThan(FAR_ZOOM);
    expect(count(page, 'one')).toBe(0);
    expect(rows(page, 'one').style.height).toBe('3rem');
    expect(heading(page, 'one', 'Dough').attributes('aria-expanded')).toBe('true');
    await goTo(page, 'Label one');
    expect(count(page, 'one')).toBe(2);
    expect(rows(page, 'one').style.height).toBe('');
  });

  it('leave the page out of the view, and come back as the box nears it', async () => {
    const page = await editor();
    await goTo(page, 'Label one');
    await open(page, 'one');
    await goTo(page, 'Label five');
    expect(viewport(page).zoom).toBeGreaterThan(FAR_ZOOM);
    expect(count(page, 'one')).toBe(0);
    await goTo(page, 'Label one');
    expect(count(page, 'one')).toBe(2);
  });

  it('draw once more to take their new height, where the app gives new settings', async () => {
    const page = await editor();
    await goTo(page, 'Label one');
    await open(page, 'one');
    await goTo(page, 'Label five');
    rowsHeight = '80px';
    const now = { ...SETTINGS, data: { cells: 'merged' } };
    await page.setProps({ nodes: [stage('one', now), ...STAGES.slice(1)] });
    await settled();
    expect(count(page, 'one')).toBe(0);
    expect(rows(page, 'one').style.height).toBe('5rem');
  });

  it('stay while the focus is in the box, so a text half typed stays too', async () => {
    const page = await editor();
    await goTo(page, 'Label one');
    await open(page, 'one');
    const note = rows(page, 'one').querySelector<HTMLInputElement>('input:not([role=switch])')!;
    note.focus();
    note.value = 'half';
    await goTo(page, 'Label five');
    expect(note.isConnected).toBe(true);
    expect(note.value).toBe('half');
    note.blur();
    await settled();
    expect(count(page, 'one')).toBe(0);
  });

  it('stay as the person presses an empty place in the form, and leave on a press elsewhere', async () => {
    const page = await editor();
    await goTo(page, 'Label one');
    await open(page, 'one');
    const note = rows(page, 'one').querySelector<HTMLInputElement>('input:not([role=switch])')!;
    note.focus();
    press(rows(page, 'one'), 'pointerdown');
    note.blur();
    press(rows(page, 'one'), 'pointerup');
    await goTo(page, 'Label five');
    expect(count(page, 'one')).toBe(2);
    press(document.body, 'pointerdown');
    await settled();
    expect(count(page, 'one')).toBe(0);
  });

  it('stay as the app turns off the field that has the focus', async () => {
    const page = await editor();
    await goTo(page, 'Label one');
    await open(page, 'one');
    const note = rows(page, 'one').querySelector<HTMLInputElement>('input:not([role=switch])')!;
    note.focus();
    note.disabled = true;
    note.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    await goTo(page, 'Label five');
    expect(count(page, 'one')).toBe(2);
  });

  it('stay while the app has not answered a value, and then leave', async () => {
    const page = await editor();
    await goTo(page, 'Label one');
    await open(page, 'one');
    const salt = rows(page, 'one').querySelector<HTMLInputElement>('[role=switch]')!;
    salt.click();
    await settled();
    expect(page.emitted('setting')).toEqual([['one-box', 'salt', false]]);
    await goTo(page, 'Label five');
    expect(count(page, 'one')).toBe(2);
    await page.setProps({ nodes: [stage('one', { ...SETTINGS }), ...STAGES.slice(1)] });
    await settled();
    expect(count(page, 'one')).toBe(0);
  });

  it('come back to Tab from either side, which goes to the nearest of them', async () => {
    const page = await editor();
    await goTo(page, 'Label one');
    await open(page, 'one');
    await open(page, 'one', 'Facts');
    await goTo(page, 'Label five');
    // Rows with nothing to focus leave no stop for Tab.
    expect(rows(page, 'one', 'Facts').hasAttribute('tabindex')).toBe(false);
    const away = rows(page, 'one');
    expect(away.getAttribute('tabindex')).toBe('0');
    expect(away.getAttribute('role')).toBe('group');
    expect(away.getAttribute('aria-label')).toBe('Dough: settings that show on focus');
    heading(page, 'one', 'Facts').element.focus();
    away.focus();
    await settled();
    expect(count(page, 'one')).toBe(2);
    expect(document.activeElement).toBe(
      rows(page, 'one').querySelector('input:not([role=switch])'),
    );
    expect(rows(page, 'one').hasAttribute('tabindex')).toBe(false);
    page.find('nav').find('button').element.focus();
    await settled();
    expect(count(page, 'one')).toBe(0);
    rows(page, 'one').focus();
    await settled();
    expect(document.activeElement).toBe(rows(page, 'one').querySelector('[role=switch]'));
  });

  it('come back to Tab at the first of them, where no heading stands before them', async () => {
    const page = await editor({
      nodes: [stage('one', { schema: SETTINGS.schema, data: {} }), ...STAGES.slice(1)],
    });
    await goTo(page, 'Label five');
    const away = box(page, 'one').find<HTMLElement>('[data-rows]').element;
    expect(away.getAttribute('aria-label')).toBe('Settings that show on focus');
    page.find('nav').find('button').element.focus();
    away.focus();
    await settled();
    expect(box(page, 'one').findAll('[data-row]')).toHaveLength(3);
    expect(document.activeElement).toBe(away.querySelector('[role=switch]'));
  });

  it('measure themselves once the pane shows, where it was hidden as their settings changed', async () => {
    const page = await editor();
    await goTo(page, 'Label one');
    await open(page, 'one');
    await goTo(page, 'Label five');
    const seen = new Map<Element, () => void>();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly resized: () => void) {}
        observe(target: Element) {
          seen.set(target, this.resized);
        }
        disconnect() {
          seen.clear();
        }
      },
    );
    const change = async (cells: string) => {
      const now = { ...SETTINGS, data: { cells } };
      await page.setProps({ nodes: [stage('one', now), ...STAGES.slice(1)] });
      await settled();
    };
    rowsHeight = 'auto';
    await change('merged');
    await change('split');
    expect(count(page, 'one')).toBe(2);
    rowsHeight = '80px';
    seen.get(rows(page, 'one'))!();
    await settled();
    expect(count(page, 'one')).toBe(0);
    expect(rows(page, 'one').style.height).toBe('5rem');
    expect(seen.size).toBe(0);
    rowsHeight = 'auto';
    await change('merged');
    expect(seen.size).toBe(1);
    page.unmount();
    expect(seen.size).toBe(0);
  });

  it('measure themselves again once a font has loaded, until the box goes', async () => {
    const page = await editor();
    await goTo(page, 'Label one');
    await open(page, 'one');
    await goTo(page, 'Label five');
    rowsHeight = '64px';
    document.fonts.dispatchEvent(new Event('loadingdone'));
    await settled();
    expect(count(page, 'one')).toBe(0);
    expect(rows(page, 'one').style.height).toBe('4rem');
    page.unmount();
    const read = vi.mocked(window.getComputedStyle);
    read.mockClear();
    document.fonts.dispatchEvent(new Event('loadingdone'));
    await settled();
    expect(read).not.toHaveBeenCalled();
  });

  it('leave the page in the open settings of a list row too, by the same rules', async () => {
    const page = await editor({ nodes: [swaps(SETTINGS), ...STAGES.slice(1)] });
    await goTo(page, 'Label one');
    await box(page, 'one').find('[aria-label="Settings of Oil"]').trigger('click');
    await settled();
    const drawnRows = () => box(page, 'one').findAll('[data-row]').length;
    expect(drawnRows()).toBe(3);
    await goTo(page, 'Label five');
    expect(drawnRows()).toBe(0);
    const away = box(page, 'one').find<HTMLElement>('[data-rows]');
    expect(away.element.style.height).toBe('3rem');
    expect(away.attributes('aria-label')).toBe('Oil: settings that show on focus');
    away.element.focus();
    await settled();
    expect(drawnRows()).toBe(3);
    const salt = box(page, 'one').find<HTMLInputElement>('[data-rows] [role=switch]').element;
    expect(document.activeElement).toBe(salt);
    salt.click();
    salt.blur();
    await settled();
    expect(page.emitted('rowSetting')).toEqual([['one-box', 'oil', 'salt', false]]);
    expect(drawnRows()).toBe(3);
    await page.setProps({ nodes: [swaps({ ...SETTINGS }), ...STAGES.slice(1)] });
    await settled();
    expect(drawnRows()).toBe(0);
  });

  it('measure nothing in a box that goes before they draw once', async () => {
    const page = await editor();
    await goTo(page, 'Label five');
    const read = vi.mocked(window.getComputedStyle);
    heading(page, 'one', 'Dough').element.click();
    // The rows mount in the page's own turn, and measure themselves in the one after this.
    await Promise.resolve();
    expect(count(page, 'one')).toBe(2);
    read.mockClear();
    page.unmount();
    await nextTick();
    expect(read).not.toHaveBeenCalled();
  });

  it('stay in a box that the network does not hold', async () => {
    const held = defineComponent({
      setup: () => {
        setupVueFlow();
        const inView = useBoxesInView({ stages: true }, shallowRef([]));
        return () => h('p', String(inView('none')));
      },
    });
    const page = await mountSuspended(held);
    expect(page.text()).toBe('true');
    page.unmount();
  });

  it('keep the view still while the focus is in them as the pane changes size', async () => {
    const page = await editor({ opensOn: 'one' });
    await resizePane({ width: 9000, height: 5000 });
    await open(page, 'one');
    const note = rows(page, 'one').querySelector<HTMLInputElement>('input:not([role=switch])')!;
    note.focus();
    const before = viewport(page);
    await resizePane({ width: 7000, height: 4000 });
    expect(viewport(page)).toEqual(before);
    note.blur();
    await resizePane({ width: 6000, height: 3000 });
    expect(viewport(page)).not.toEqual(before);
  });

  it('keep a box that the view went to still while the focus is in them as the pane gets smaller', async () => {
    const page = await editor({ opensOn: 'one', selected: 'one-box' });
    await resizePane({ width: 9000, height: 5000 });
    await open(page, 'one');
    page.vm.showBox('one-box');
    await settled();
    const note = rows(page, 'one').querySelector<HTMLInputElement>('input:not([role=switch])')!;
    note.focus();
    const before = viewport(page);
    await resizePane({ width: 9000, height: BOX.height + REM });
    expect(viewport(page)).toEqual(before);
    note.blur();
    await resizePane({ width: 9000, height: BOX.height + REM - 1 });
    expect(viewport(page)).not.toEqual(before);
  });

  it('come into view as the pane grows', async () => {
    const page = await editor();
    await goTo(page, 'Label one');
    await open(page, 'one');
    await goTo(page, 'Label five');
    expect(count(page, 'one')).toBe(0);
    await resizePane({ width: 9000, height: 500 });
    await settled();
    expect(count(page, 'one')).toBe(2);
  });
});
