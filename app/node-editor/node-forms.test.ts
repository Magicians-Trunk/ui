import axe from 'axe-core';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import { PANE, drawn, stagedEditor, useStagedPages } from '../../test/staged-editor.ts';
import MagiciansNodeForms from './MagiciansNodeForms.vue';
import MagiciansNodeItem from './MagiciansNodeItem.vue';
import type { EditorNode, NodeKind, NodeSettings } from './types.ts';

const control = (name: string) => ({ type: 'Control', scope: `#/properties/${name}` });
const ELEMENTS = [
  control('name'),
  { type: 'Group', label: 'Dough', elements: [control('salt')] },
  {
    type: 'Group',
    label: 'Loaf',
    elements: [control('note'), control('cells'), control('crust')],
  },
];
const PROPERTIES: NonNullable<NodeSettings['schema']['properties']> = {
  name: { title: 'Name', type: 'string' },
  salt: { title: 'Salt', type: 'boolean', default: false },
  note: { title: 'Note', type: 'string', default: '' },
  crust: { title: 'Crust', type: 'string', readOnly: true },
  cells: { title: 'Cells', type: 'string', readOnly: true },
};
const SETTINGS: NodeSettings = {
  schema: {
    type: 'object',
    properties: PROPERTIES,
  },
  uischema: {
    type: 'VerticalLayout',
    elements: ELEMENTS,
  },
  data: { name: 'Rye', salt: true, cells: 'as they stand', crust: 'thin' },
  columns: 2,
};
const ROW: NodeSettings = {
  schema: { type: 'object', properties: { replace: { title: 'Replace', type: 'string' } } },
  data: { replace: 'a' },
};
const node = (id: string, more: Partial<EditorNode> = {}): EditorNode => ({
  id,
  kind: 'step',
  label: `Label ${id}`,
  bypassed: false,
  displayed: false,
  ...more,
});
const row = (id: string) => ({ id, label: `Row ${id}`, bypassed: false, settings: ROW });
const NODES = [
  node('bread', { settings: SETTINGS, detail: 'Two loaves' }),
  node('list', { kind: 'list', rows: ['0', '1', '2'].map(row), spoken: 'List of rows' }),
];

useStagedPages();

async function forms(props: Record<string, unknown> = {}, slots = {}) {
  const page = await mountSuspended(MagiciansNodeForms, {
    props: { nodes: NODES, ...props },
    slots,
    attachTo: document.body,
  });
  await drawn();
  return page;
}
type Page = Awaited<ReturnType<typeof forms>>;
const grip = (page: Page, label: string) =>
  page.find<HTMLButtonElement>(`button[aria-label="Move ${label}"]`);
const line = (page: Page) => page.find('[role=status]').text();
/** What a press on each row does, but on the name's row. */
const presses = (name: string) => (name === 'name' ? undefined : 'Picks this row');
/** The rows that show marked, as their text. */
const marked = (page: Page) => page.findAll('[data-highlighted]').map((each) => each.text());
/** Presses Enter in the search. */
const enter = (page: Page, more = {}) =>
  page.find('input[type=search]').trigger('keydown', { key: 'Enter', ...more });
/** Presses keys on a grip, one after another. */
async function keys(page: Page, label: string, ...pressed: string[]) {
  for (const key of pressed) {
    await grip(page, label).trigger('keydown', { key });
  }
  await drawn();
}
/** Sends the pointer to a grip, this far down from where it pressed it. */
async function point(page: Page, label: string, type: string, y: number) {
  const { element } = grip(page, label);
  element.setPointerCapture = () => undefined;
  const at = { button: 0, pointerId: 1, clientX: 100, clientY: 100 + y };
  element.dispatchEvent(new PointerEvent(type, { bubbles: true, ...at }));
  await drawn();
}
const headings = (page: Page) =>
  page.findAll('[data-heading]').map((each) => each.text().replaceAll(/\s+/g, ' '));
const field = (page: Page, name: string) => page.find(`[id^="#/properties/${name}"]`);

describe('the forms of nodes on a page of their own', () => {
  it('show each node by its name, with its rows in one column under their headings', async () => {
    const page = await forms({}, { contents: 'More of it' });
    expect(page.findAll('h3').map((each) => each.text())).toEqual(['Label bread', 'Label list']);
    expect(page.text()).toContain('Two loaves');
    expect(page.text()).toContain('More of it');
    expect(headings(page)).toEqual(['Not the default1 setting', 'Loaf3 settings']);
    expect(page.find('.grid-cols-2').exists()).toBe(false);
    expect(page.findAll('section[data-node]').map((each) => each.attributes('aria-label'))).toEqual(
      ['Label bread', 'List of rows'],
    );
    vi.useRealTimers();
    const { violations } = await axe.run(page.element, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(violations).toEqual([]);
  });

  it('take a press on a row that only shows a text, where the page asks for one', async () => {
    const page = await forms({
      presses: (name: string) => (name === 'cells' ? 'Picks this row' : undefined),
    });
    await page.findAll('[data-heading]')[1]!.trigger('click');
    await drawn();
    const buttons = page.findAll<HTMLButtonElement>('[data-row] button[title*="Picks this row"]');
    expect(buttons.map((each) => each.text())).toEqual(['Cells']);
    expect(buttons[0]!.attributes('title')).toBe('Cells: as they stand\nPicks this row');
    await buttons[0]!.trigger('click');
    expect(page.emitted('press')).toEqual([['bread', 'cells']]);
    vi.useRealTimers();
    const { violations } = await axe.run(page.element, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(violations).toEqual([]);
  });

  describe('with a search and a press on the rows that only show a text', () => {
    const FOUND: NodeSettings = {
      ...SETTINGS,
      schema: {
        type: 'object',
        properties: {
          ...PROPERTIES,
          size: { title: 'Size', type: 'string', readOnly: true, default: 'small' },
        },
      },
      uischema: { type: 'VerticalLayout', elements: [...ELEMENTS, control('size')] },
      data: { ...SETTINGS.data, size: 'large' },
      search: {
        label: 'Search the rows',
        says: 'Finds a row by its name',
        texts: { name: 'name', cells: 'cells crumb', crust: 'crust crumb', size: 'size' },
        counted: (count, of) => `${count} of ${of} rows`,
        takes: (name) => `Enter picks ${name}.`,
      },
    };

    /** The forms, with words typed in the search. */
    async function searched(words: string, found = FOUND) {
      const page = await forms({ nodes: [node('bread', { settings: found })], presses });
      await page.find('input[type=search]').setValue(words);
      await drawn();
      return page;
    }

    it('mark the first row that the search finds, say it, and take it by Enter', async () => {
      const page = await searched('crumb');
      expect(marked(page)).toEqual([expect.stringContaining('Cells')]);
      expect(line(page)).toBe('2 of 6 rows Enter picks cells.');
      await enter(page);
      expect(page.emitted('press')).toEqual([['bread', 'cells']]);
    });

    it('take a row that differs from its default first, while its heading is open', async () => {
      const page = await searched('size');
      expect(marked(page)).toEqual([expect.stringContaining('Size')]);
      await page.find('[data-heading]').trigger('click');
      await drawn();
      expect(marked(page)).toEqual([]);
      await enter(page);
      expect(page.emitted('press')).toBeUndefined();
    });

    it.each([
      ['is empty', ''],
      ['finds nothing', 'rye'],
      ['finds only a row that takes no press', 'name'],
    ])('take nothing by Enter where the search %s', async (_what, words) => {
      const page = await searched(words);
      expect(marked(page)).toEqual([]);
      expect(line(page)).not.toContain('Enter');
      await enter(page);
      expect(page.emitted('press')).toBeUndefined();
    });

    it('take nothing by the Enter that ends a composed character, or under a folded heading', async () => {
      const page = await searched('crumb');
      await enter(page, { isComposing: true });
      const all = page.findAll('[data-heading]');
      await all.find((each) => each.text().startsWith('Loaf'))!.trigger('click');
      await drawn();
      expect(marked(page)).toEqual([]);
      await enter(page);
      expect(page.emitted('press')).toBeUndefined();
    });

    it('say only the count where the page has no words for the row', async () => {
      const page = await searched('crumb', {
        ...FOUND,
        search: { ...FOUND.search!, takes: undefined },
      });
      expect(line(page)).toBe('2 of 6 rows');
    });
  });

  it('draw a row that only shows a text with no button, where the page takes no press', async () => {
    const page = await forms();
    await page.findAll('[data-heading]')[1]!.trigger('click');
    await drawn();
    expect(page.find('[id^="#/properties/cells"]').text()).toBe('as they stand');
    expect(page.findAll('[data-row] button').map((each) => each.text())).not.toContain('Cells');
  });

  it('tell of a new value of a node, and of a row of its list', async () => {
    const page = await forms();
    await page.find('[role=switch][id*="salt"]').trigger('click');
    expect(page.emitted('setting')).toEqual([['bread', 'salt', false]]);
    await page.find('[aria-label="Settings of Row 1"]').trigger('click');
    await drawn();
    await field(page, 'replace').setValue('b');
    expect(page.emitted('rowSetting')).toEqual([['list', '1', 'replace', 'b']]);
    await page.find('[aria-label="Row 2: On"]').trigger('click');
    expect(page.emitted('bypassRow')).toEqual([['list', '2', true]]);
  });

  it('move a row of a list by the keys, which scrolls the page to it', async () => {
    const scrolled = vi.fn<(this: Element) => void>();
    Element.prototype.scrollIntoView = scrolled;
    const page = await forms();
    await keys(page, 'Row 0', ' ', 'ArrowDown');
    await drawn();
    expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' });
    expect(line(page)).toContain('row 2 of 3 in Label list');
    await keys(page, 'Row 0', ' ');
    expect(page.emitted('reorder')).toEqual([['list', ['1', '0', '2']]]);
  });

  it('move a row of a list by the pointer, and one at a time', async () => {
    const page = await forms();
    await point(page, 'Row 0', 'pointerdown', 0);
    await point(page, 'Row 0', 'pointermove', 10);
    await point(page, 'Row 0', 'pointermove', 2 * PANE.height);
    expect(grip(page, 'Row 0').attributes('aria-pressed')).toBe('true');
    await keys(page, 'Row 2', ' ');
    expect(grip(page, 'Row 2').attributes('aria-pressed')).toBe('false');
    await point(page, 'Row 0', 'pointerup', 2 * PANE.height);
    expect(page.emitted('reorder')).toEqual([['list', ['1', '2', '0']]]);
  });

  it('take no change, and say why, while the parent takes none', async () => {
    const page = await forms({ readOnly: 'A run is under way.' });
    expect(page.find('[role=switch][id*="salt"]').attributes('title')).toContain(
      'A run is under way.',
    );
    expect(grip(page, 'Row 0').attributes('title')).toBe('A run is under way.');
  });

  it('show a row that the page asks for under its open heading, with the focus in it', async () => {
    const page = await forms();
    const ask = async (at: string, name: string) => {
      page.vm.showRow(at, name);
      await drawn();
      return document.activeElement?.id;
    };
    expect(await ask('bread', 'note')).toContain('#/properties/note');
    expect(headings(page)).toHaveLength(2);
    expect(await ask('bread', 'name')).toContain('#/properties/name');
    expect(await ask('bread', 'note')).toContain('#/properties/note');
    await page.find('[data-heading]').trigger('click');
    expect(await ask('bread', 'salt')).toContain('#/properties/salt');
    // A row that only shows a text has no field, so the focus stays.
    expect(await ask('bread', 'cells')).toContain('#/properties/salt');
  });
});

describe('a row of the node editor that the app asks for', () => {
  const STAGE: NodeKind = {
    id: 'stage',
    label: 'Stage',
    form: 'group',
    inputs: [],
    outputs: [],
    flags: false,
  };
  const STEP: NodeKind = { ...STAGE, id: 'step', label: 'Step', form: 'step' };

  it('shows in its box, at a size to read, with the focus in it', async () => {
    const page = await stagedEditor({
      nodes: [node('s', { kind: 'stage', nodes: [node('bread', { settings: SETTINGS })] })],
      kinds: [STAGE, STEP],
      expanded: ['s'],
    });
    page.vm.showRow('bread', 'note');
    await drawn();
    await drawn();
    expect(document.activeElement?.id).toContain('#/properties/note');
  });
});

/** An item that the app draws under a form. */
const itemUnderForm = () => h(MagiciansNodeItem, { item: 'x', title: 'File x' }, () => 'x');

describe('an item that the app draws under a form', () => {
  it('stays as it is on a press, since a page of forms has no path to light', async () => {
    const page = await forms({}, { contents: itemUnderForm });
    const item = page.find('[data-item="x"]');
    await item.trigger('click');
    expect(item.attributes()).toMatchObject({ 'aria-pressed': 'false', title: 'File x' });
    expect(item.attributes('data-on')).toBeUndefined();
    page.unmount();
  });
});

describe('a value that a person types in a row', () => {
  it('goes to the app once, with no old one after it, where new settings come along with it', async () => {
    const page = await forms();
    const name = page.find<HTMLInputElement>('[id^="#/properties/name"]');
    name.element.value = 'Oat';
    name.element.dispatchEvent(new Event('input', { bubbles: true }));
    name.element.dispatchEvent(new Event('change', { bubbles: true }));
    const again = { ...SETTINGS, data: { ...SETTINGS.data } };
    void page.setProps({ nodes: [node('bread', { settings: again })] });
    await drawn();
    expect(page.emitted('setting')).toEqual([['bread', 'name', 'Oat']]);
    page.unmount();
  });
});
