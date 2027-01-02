import { mountSuspended } from '@nuxt/test-utils/runtime';
import axe from 'axe-core';
import { afterEach, assert, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive } from 'vue';
import type { Mark } from '../jsonforms/row.ts';
import MagiciansNodeEditor from './MagiciansNodeEditor.vue';
import { asForeign } from '../../test/other-window.ts';
import { countMarks, headingsOf, saysOf } from './settings-form.ts';
import type { EditorNode, NodeKind, NodeSettings } from './types.ts';
import { flowIn } from '../../test/flow-in.ts';

const KINDS: NodeKind[] = [
  { id: 'step', label: 'Step', form: 'step', inputs: [], outputs: [], flags: false },
  { id: 'list', label: 'List', form: 'list', inputs: [], outputs: [], flags: false },
  { id: 'stage', label: 'Stage', form: 'group', inputs: [], outputs: [], flags: false },
];
const step = (id: string, more: Partial<EditorNode> = {}): EditorNode => ({
  id,
  kind: 'step',
  label: `Label ${id}`,
  position: { x: 0, y: 0 },
  bypassed: false,
  displayed: false,
  ...more,
});
const mark = (label: string, reason: string, colour: Mark['colour']): Mark => ({
  label,
  reason,
  colour,
});
const control = (name: string) => ({ type: 'Control', scope: `#/properties/${name}` });
const group = (label: string, ...names: string[]) => ({
  type: 'Group',
  label,
  elements: names.map(control),
});

const SETTINGS: NodeSettings = {
  schema: {
    type: 'object',
    properties: {
      kind: { title: 'Kind', enum: ['wheat', 'rye', 'spelt'], default: 'wheat' },
      salt: { title: 'Salt', type: 'boolean', default: true, description: 'Adds salt.' },
      note: { title: 'Note', type: 'string', default: '', description: 'Says more.' },
      cells: { title: 'Cells', type: 'string', readOnly: true, default: 'as they stand' },
      risen: { title: 'Risen', type: 'boolean', readOnly: true, default: true },
      size: {
        title: 'Size',
        oneOf: [
          { const: 1, title: 'Small' },
          { const: 2, title: 'Large' },
        ],
        default: 1,
      },
      count: { title: 'Count', type: 'integer', default: 3 },
    },
  },
  uischema: {
    type: 'VerticalLayout',
    elements: [
      group('Dough', 'kind', 'salt', 'cells', 'risen'),
      group('Loaf', 'note', 'size', 'count'),
    ],
  },
  data: { salt: false },
  options: {
    kind: [
      { id: 'wheat', label: 'Wheat', choices: ['wheat'] },
      { id: 'rye', label: 'Rye', choices: ['rye'], mark: mark('part', 'Whole kilos.', 'info') },
      {
        id: 'spelt',
        label: 'Spelt',
        choices: ['spelt'],
        mark: mark('stops', 'No spelt.', 'warning'),
      },
    ],
    salt: [
      { id: 'salt', label: 'Salt', mark: mark('part', 'Half of it.', 'info') },
      { id: 'sea', label: 'Sea salt', mark: mark('ignored', 'None here.', 'error') },
    ],
    note: [{ id: 'note', label: 'Note' }],
  },
  unavailable: { size: 'Only one size sells.' },
};

const mounted: { unmount: () => void }[] = [];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
});
afterEach(() => {
  for (const page of mounted.splice(0)) {
    page.unmount();
  }
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

async function drawn() {
  vi.advanceTimersByTime(1);
  for (let tick = 0; tick < 5; tick += 1) {
    await nextTick();
  }
}

const given = (settings: NodeSettings, name: string, value: unknown) => ({
  ...settings,
  data: { ...settings.data, [name]: value },
});
const stage = (nodes: EditorNode[]) => [step('s', { kind: 'stage', nodes })];
/** Mounts the editor over an app that takes each change of a setting, unless `takes` is off. */
async function editor(
  nodes: EditorNode[],
  props: Record<string, unknown> = {},
  takes = true,
  mixins: object[] = [],
) {
  let now = nodes;
  const put = (id: string, to: (node: EditorNode) => EditorNode) => {
    now = now.map((each) => (each.id === id ? to(each) : each));
    void page.setProps({ nodes: now });
  };
  const page = await mountSuspended(MagiciansNodeEditor, {
    props: {
      nodes,
      wires: [],
      kinds: KINDS,
      rootLabel: 'Bakery',
      ...(takes && {
        onSetting: (id: string, name: string, value: unknown) =>
          put(id, (each) => ({ ...each, settings: given(each.settings!, name, value) })),
      }),
      ...props,
    },
    global: { mixins },
    attachTo: document.body,
  });
  mounted.push(page);
  await drawn();
  return { page, put };
}
type Page = Awaited<ReturnType<typeof editor>>['page'];

const box = (page: Page, id: string) => page.find(`[data-network] [data-node="${id}"]`);
const headings = (page: Page, id = 'a') => box(page, id).findAll('[data-heading]');
const heading = (page: Page, label: string, id = 'a') =>
  headings(page, id).find((each) => each.text().startsWith(label))!;
const rows = (page: Page, label: string, id = 'a') =>
  heading(page, label, id).element.closest('section')!.querySelectorAll('[data-row]');
/** The name of each row that a heading shows. */
const names = (page: Page, label: string, id = 'a') =>
  Array.from(rows(page, label, id), (row) => row.querySelector('[title]')!.textContent);
/** The control that a row's label names. */
function field<Field extends HTMLElement = HTMLInputElement>(page: Page, label: string, id = 'a') {
  const its = box(page, id)
    .findAll('label[for]')
    .find((each) => each.text() === label)!;
  return page.find<Field>(`[id="${its.attributes('for')}"]`);
}
async function open(page: Page, label: string, id = 'a') {
  await heading(page, label, id).trigger('click');
  await drawn();
}
/** Moves the focus from the form to the page. */
async function leave() {
  const { activeElement } = document;
  assert(activeElement instanceof HTMLElement);
  activeElement.blur();
  await drawn();
}

describe("the form in a node's box", () => {
  it('lists what differs from its default first, open, and folds the rest with counts', async () => {
    const { page } = await editor([step('a', { settings: SETTINGS })]);
    expect(headings(page).map((each) => each.text())).toEqual([
      'Not the default1 setting',
      'Dough3 settings',
      'Loaf3 settings',
    ]);
    expect(headings(page).map((each) => each.attributes('aria-expanded'))).toEqual([
      'true',
      'false',
      'false',
    ]);
    expect(names(page, 'Not the default')).toEqual(['Salt']);
    expect(rows(page, 'Dough')).toHaveLength(0);
    await open(page, 'Dough');
    expect(names(page, 'Dough')).toEqual(['Kind', 'Cells', 'Risen']);
    await open(page, 'Not the default');
    expect(rows(page, 'Not the default')).toHaveLength(0);
    await open(page, 'Dough');
    expect(rows(page, 'Dough')).toHaveLength(0);
  });

  it('finds rows by their words, says how many match, and leaves out a heading with none', async () => {
    const { page } = await editor([
      step('a', {
        settings: {
          ...SETTINGS,
          search: {
            label: 'Search the bakery',
            says: 'Finds a setting by its name',
            texts: { kind: 'Kind of flour', salt: 'Salt', cells: 'Cells', risen: 'Risen' },
            counted: (count, of) => `${count} of ${of} match`,
          },
        },
      }),
    ]);
    const search = box(page, 'a').find<HTMLInputElement>('input[type=search]');
    const says = () => box(page, 'a').find('[data-form-search] [role=status]').text();
    const find = async (words: string) => {
      await search.setValue(words);
      await drawn();
    };
    expect(search.attributes()).toMatchObject({
      'aria-label': 'Search the bakery',
      title: 'Finds a setting by its name',
    });
    expect(says()).toBe('7 of 7 match');
    await find(' FLOUR ');
    expect(says()).toBe('1 of 7 match');
    expect(headings(page).map((each) => each.text())).toEqual(['Dough1 setting']);
    expect(names(page, 'Dough')).toEqual(['Kind']);
    await open(page, 'Dough');
    expect(rows(page, 'Dough')).toHaveLength(0);
    await find('s');
    expect(names(page, 'Not the default')).toEqual(['Salt']);
    expect(names(page, 'Dough')).toEqual(['Cells', 'Risen']);
    await find('no such');
    expect(says()).toBe('0 of 7 match');
    expect(headings(page)).toEqual([]);

    const outer = vi.fn<(event: Event) => void>();
    page.element.addEventListener('keydown', outer);
    await search.trigger('keydown', { key: 'Escape' });
    await drawn();
    expect(outer).not.toHaveBeenCalled();
    expect(search.element.value).toBe('');
    expect(headings(page).map((each) => each.attributes('aria-expanded'))).toEqual([
      'true',
      'false',
      'false',
    ]);
    await search.trigger('keydown', { key: 'Escape' });
    expect(outer).toHaveBeenCalledOnce();
  });

  it('draws a switch, a native select, a field, a number and a text, each with its tooltip', async () => {
    const { page } = await editor([step('a', { settings: SETTINGS })]);
    await open(page, 'Dough');
    await open(page, 'Loaf');
    expect(field(page, 'Salt').attributes()).toMatchObject({
      role: 'switch',
      title: 'Salt: Off\nAdds salt.',
    });
    expect(field(page, 'Kind').element.tagName).toBe('SELECT');
    expect(field(page, 'Kind').attributes('title')).toBe('Kind: wheat');
    expect(field(page, 'Note').attributes('title')).toBe('Note: empty\nSays more.');
    expect(field(page, 'Count').attributes()).toMatchObject({ type: 'number', title: 'Count: 3' });
    const text = (label: string) =>
      Array.from(rows(page, 'Dough')).find((row) => row.textContent.startsWith(label))!;
    expect(text('Cells').textContent).toBe('Cellsas they stand');
    expect(text('Cells').querySelector('[title]')!.getAttribute('title')).toBe(
      'Cells: as they stand',
    );
    expect(text('Risen').textContent).toBe('RisenYes');
    expect(text('Risen').querySelector('[title]')!.getAttribute('title')).toBe('Risen: Yes');
    expect(text('Risen').querySelector('input')).toBeNull();
  });

  it('keeps a changed row in its place until the focus leaves the form, and then moves it', async () => {
    const { page } = await editor([step('a', { settings: SETTINGS })]);
    await open(page, 'Dough');
    const kind = field<HTMLSelectElement>(page, 'Kind');
    kind.element.focus();
    await kind.setValue('1');
    await drawn();
    expect(page.emitted('setting')).toEqual([['a', 'kind', 'rye']]);
    expect(names(page, 'Dough')).toEqual(['Kind', 'Cells', 'Risen']);
    expect(document.activeElement).toBe(kind.element);
    field(page, 'Salt').element.focus();
    await drawn();
    expect(names(page, 'Dough')).toEqual(['Kind', 'Cells', 'Risen']);
    await leave();
    expect(names(page, 'Dough')).toEqual(['Cells', 'Risen']);
    expect(names(page, 'Not the default')).toEqual(['Kind', 'Salt']);
  });

  it('shows the note of a row under its name, and says it in the tooltip', async () => {
    const noted = { ...control('salt'), options: { note: 'Too much stops the yeast.' } };
    const settings = { ...SETTINGS, uischema: { type: 'VerticalLayout', elements: [noted] } };
    const { page } = await editor([step('a', { settings })]);
    expect(box(page, 'a').findAll('[data-row-note]')).toHaveLength(1);
    expect(box(page, 'a').find('[data-row] [data-row-note]').text()).toBe(
      'Too much stops the yeast.',
    );
    expect(field(page, 'Salt').attributes('title')).toContain(
      'Adds salt.\nToo much stops the yeast.',
    );
  });

  it('shows, changes and drops the note of a row as its value changes', async () => {
    const { page } = await editor([step('a', { settings: noted() })]);
    const notes = () =>
      box(page, 'a')
        .findAll('[data-row-note]')
        .map((note) => note.text());
    expect(notes()).toEqual([]);
    for (const note of ['A little.', 'Too much.']) {
      await page.setProps({ nodes: [step('a', { settings: noted(note) })] });
      expect(notes()).toEqual([note]);
      expect(field(page, 'Salt').attributes('title')).toContain(note);
    }
    await page.setProps({ nodes: [step('a', { settings: noted() })] });
    expect(notes()).toEqual([]);
  });

  it('gives each row its own control and value as the rows move', async () => {
    const { page } = await editor([step('a', { settings: SETTINGS })], { marked: 'not full' });
    await open(page, 'Loaf');
    const note = field(page, 'Note');
    note.element.focus();
    await note.setValue('Warm');
    await note.trigger('change');
    await leave();
    expect(names(page, 'Not the default')).toEqual(['Salt', 'Note']);
    expect(names(page, 'Loaf')).toEqual(['Size', 'Count']);
    expect(field(page, 'Note').element.value).toBe('Warm');
    expect(field<HTMLSelectElement>(page, 'Size').element.selectedOptions[0]!.text).toBe('Small');
    expect(field(page, 'Count').element.value).toBe('3');
    expect(field(page, 'Salt').attributes('role')).toBe('switch');
    expect(box(page, 'a').findAll('[data-row-mark]')).toHaveLength(1);
    expect(page.emitted('setting')).toEqual([['a', 'note', 'Warm']]);
  });

  it('keeps the rows still through a press, so its click meets its control', async () => {
    const { page } = await editor([step('a', { settings: SETTINGS }), step('b')]);
    const salt = field(page, 'Salt');
    salt.element.focus();
    await salt.setValue(true);
    await drawn();
    box(page, 'b').element.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await leave();
    expect(names(page, 'Not the default')).toEqual(['Salt']);
    window.dispatchEvent(new Event('pointerup'));
    await drawn();
    expect(headings(page).map((each) => each.text())).toEqual([
      'Dough4 settings',
      'Loaf3 settings',
    ]);
  });

  it('keeps the rows still while the window is away', async () => {
    const { page } = await editor([step('a', { settings: SETTINGS })]);
    const salt = field(page, 'Salt');
    salt.element.focus();
    await salt.setValue(true);
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    await salt.trigger('focusout');
    await drawn();
    expect(names(page, 'Not the default')).toEqual(['Salt']);
  });

  it('tells of a text once it is entered, takes it back on Escape, and keeps it empty', async () => {
    const outer = vi.fn<(event: Event) => void>();
    const { page } = await editor([
      step('a', { settings: { ...SETTINGS, data: { note: 'Warm' } } }),
    ]);
    page.element.addEventListener('keydown', outer);
    const note = field(page, 'Note');
    note.element.value = 'Hot';
    await note.trigger('input');
    expect(page.emitted('setting')).toBeUndefined();
    await note.trigger('keydown', { key: 't' });
    expect(note.element.value).toBe('Hot');
    expect(outer).toHaveBeenCalledOnce();
    outer.mockClear();
    await note.trigger('keydown', { key: 'Escape' });
    expect(note.element.value).toBe('Warm');
    expect(outer).not.toHaveBeenCalled();
    await typeIn(note, '');
    await note.trigger('change');
    await drawn();
    expect(page.emitted('setting')).toEqual([['a', 'note', '']]);
  });

  it('empties a field that had no value on Escape', async () => {
    const schema = { type: 'object', properties: { who: { title: 'Who', type: 'string' } } };
    const { page } = await editor([step('a', { settings: { schema, data: {} } })]);
    const who = field(page, 'Who');
    who.element.value = 'The early shift';
    await who.trigger('keydown', { key: 'Escape' });
    expect(who.element.value).toBe('');
    expect(page.emitted('setting')).toBeUndefined();
  });

  it('keeps an entered value until the app gives new settings, which can refuse it', async () => {
    const { page, put } = await editor([step('a', { settings: SETTINGS })], {}, false);
    const salt = field(page, 'Salt');
    await salt.setValue(true);
    await drawn();
    expect(salt.element.checked).toBe(true);
    await open(page, 'Dough');
    await open(page, 'Loaf');
    await field(page, 'Count').setValue('4');
    await field(page, 'Count').trigger('change');
    await drawn();
    expect(page.emitted('setting')).toEqual([
      ['a', 'salt', true],
      ['a', 'count', 4],
    ]);
    put('a', (each) => ({ ...each, settings: { ...SETTINGS } }));
    await drawn();
    expect(salt.element.checked).toBe(false);
    expect(field(page, 'Count').element.value).toBe('3');
    expect(page.emitted('setting')).toHaveLength(2);
  });

  it('shows a value that is no choice, and changes it only when the person does', async () => {
    const { page } = await editor([
      step('a', { settings: { ...SETTINGS, data: { kind: 'oat' } } }),
    ]);
    const kind = field<HTMLSelectElement>(page, 'Kind');
    expect(kind.element.selectedOptions[0]!.text).toBe('oat');
    expect(kind.attributes('title')).toBe('Kind: oat');
    expect(page.emitted('setting')).toBeUndefined();
  });

  it('says that a text with no value is not set', async () => {
    const { page } = await editor([
      step('a', {
        settings: {
          schema: {
            type: 'object',
            properties: { cells: { title: 'Cells', type: 'string', readOnly: true } },
          },
          data: {},
        },
      }),
    ]);
    expect(box(page, 'a').find('[data-row]').text()).toBe('CellsNot set');
  });

  it('gives a value that is a list or an object in the tooltip too', async () => {
    const env: NodeSettings = {
      schema: {
        type: 'object',
        properties: {
          env: {
            title: 'Environment',
            type: 'object',
            additionalProperties: { type: 'string' },
            readOnly: true,
          },
        },
      },
      data: { env: { A: '1' } },
    };
    const { page } = await editor([step('a', { settings: env })]);
    expect(box(page, 'a').find('[data-row] [title]').attributes('title')).toBe(
      'Environment: {"A":"1"}',
    );
  });

  it('says why a row, a node or a network can not change, and keeps it in reach', async () => {
    const { page, put } = await editor([step('a', { settings: SETTINGS })]);
    await open(page, 'Loaf');
    expect(field(page, 'Size').attributes()).toMatchObject({
      'aria-disabled': 'true',
      title: 'Only one size sells.',
    });
    const named = box(page, 'a')
      .findAll('[data-row] label')
      .find((label) => label.text() === 'Size');
    expect(named!.attributes('title')).toMatch(/^Size: .+\nOnly one size sells\.$/s);
    expect(field(page, 'Note').attributes('aria-disabled')).toBeUndefined();
    put('a', (each) => ({ ...each, unavailable: 'Closed.' }));
    await drawn();
    for (const label of ['Salt', 'Note', 'Size', 'Count']) {
      expect(field(page, label).attributes()).toMatchObject({
        'aria-disabled': 'true',
        title: 'Closed.',
      });
      expect(field(page, label).attributes('disabled')).toBeUndefined();
    }
    expect(field(page, 'Note').attributes('readonly')).toBeDefined();
    put('a', (each) => ({ ...each, unavailable: undefined }));
    await page.setProps({ readOnly: 'Only to look at.' });
    await drawn();
    expect(field(page, 'Salt').attributes('title')).toBe('Only to look at.');
  });

  it('sets the headings of a wide box in two columns, and lists loose rows under none', async () => {
    const loose = { type: 'HorizontalLayout', elements: [control('count')] };
    const unnamed = { type: 'Group', elements: [control('size')] };
    const wide: NodeSettings = {
      ...SETTINGS,
      columns: 2,
      uischema: {
        type: 'VerticalLayout',
        elements: [loose, { type: 'Label' }, ...SETTINGS.uischema!.elements, unnamed],
      },
    };
    const { page } = await editor([step('a', { settings: wide })]);
    const grid = box(page, 'a').find('[data-node-settings] > .grid');
    expect(grid.classes()).toContain('grid-cols-2');
    expect(Array.from(grid.element.children, (column) => column.children.length)).toEqual([2, 2]);
    expect(field(page, 'Count').exists()).toBe(true);
    expect(headingsOf(wide).map(({ label }) => label)).toEqual([undefined, 'Dough', 'Loaf', '']);
  });

  it('names every control of the form, and nests none in another, by axe', async () => {
    const { page } = await editor(
      [step('a', { settings: SETTINGS, skippable: true, removable: true, runsBack: 'part' })],
      { marked: 'not full' },
    );
    await open(page, 'Dough');
    await open(page, 'Loaf');
    vi.useRealTimers();
    const { violations } = await axe.run(page.element, {
      runOnly: {
        type: 'rule',
        values: ['button-name', 'label', 'select-name', 'nested-interactive', 'aria-allowed-attr'],
      },
    });
    expect(violations.map(({ id }) => id)).toEqual([]);
  });

  it('keeps a press in a field from the network, and lets one beside it pan', async () => {
    const { page } = await editor([step('a', { settings: SETTINGS })]);
    await open(page, 'Loaf');
    const heard = vi.fn<(event: Event) => void>();
    page.element.addEventListener('mousedown', heard);
    await field(page, 'Note').trigger('mousedown');
    expect(heard).not.toHaveBeenCalled();
    await box(page, 'a').find('[data-row] label').trigger('mousedown');
    expect(heard).toHaveBeenCalledOnce();
  });

  it('draws only the box of the row that changes again, and moves the ones under it', async () => {
    let height = 60;
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.closest('[data-node="b"]') === null ? 60 : height;
    });
    const observed = new Map<Element, () => void>();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly resized: (entries: { target: Element }[]) => void) {}
        observe(target: Element) {
          const tell = () => this.resized([{ target }]);
          observed.set(target, tell);
          tell();
        }
        unobserve() {}
        disconnect() {}
      },
    );
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        getContext() {
          return { font: '', measureText: (text: string) => ({ width: text.length * 50 }) };
        }
      },
    );
    // The test page gives later props as reactive ones, so the boxes are reactive from the start.
    const boxes = reactive(['a', 'b', 'c'].map((id) => step(id, { settings: SETTINGS })));
    const redrawn: (string | undefined)[] = [];
    let counts = false;
    const watching = {
      updated(this: { $el: Node }) {
        const node = this.$el.parentElement?.closest('[data-node]') ?? this.$el;
        if (counts && node instanceof Element && node.hasAttribute('data-node')) {
          redrawn.push(node.getAttribute('data-node')!);
        }
      },
    };
    const { page } = await editor(
      stage(boxes),
      {
        stages: true,
        expanded: ['s'],
        opensOn: 's',
        onSetting: (id: string, name: string, value: unknown) =>
          page.setProps({
            nodes: stage(
              boxes.map((each) =>
                each.id === id
                  ? {
                      ...each,
                      settings: { ...SETTINGS, data: { ...SETTINGS.data, [name]: value } },
                    }
                  : each,
              ),
            ),
          }),
      },
      true,
      [watching],
    );
    await drawn();
    const topOf = (id: string) =>
      flowIn(page)
        .props('nodes')
        .find((each) => each.id === id)!.position.y;
    const before = topOf('c');
    counts = true;
    await field(page, 'Salt', 'b').setValue(true);
    height += 24;
    observed.get(box(page, 'b').find('[data-node-head]').element)!();
    await drawn();
    counts = false;
    expect(topOf('c')).toBe(before + 24);
    expect(page.emitted('setting')).toEqual([['b', 'salt', true]]);
    expect(new Set(redrawn)).toEqual(new Set(['b']));
  });
});

describe('the marks of the options', () => {
  it('shows no mark until the app asks for them', async () => {
    const { page } = await editor([step('a', { settings: SETTINGS })]);
    expect(page.find('[data-row-mark]').exists()).toBe(false);
    expect(headings(page)[0]!.text()).toBe('Not the default1 setting');
  });

  it('says a mark that always shows, before the app asks for marks', async () => {
    const always = structuredClone(SETTINGS);
    always.options!.kind!.at(-1)!.mark!.always = true;
    const { page } = await editor([step('a', { settings: always })]);
    await open(page, 'Dough');
    const kind = field<HTMLSelectElement>(page, 'Kind');
    expect(Array.from(kind.element.options, (option) => option.text)).toEqual([
      'wheat',
      'rye',
      'spelt (stops)',
    ]);
    expect(kind.attributes('title')).toBe('Kind: wheat\nspelt: stops. No spelt.');
    expect(page.find('[data-row-mark]').exists()).toBe(false);
    await kind.setValue('2');
    await drawn();
    expect(page.findAll('[data-row-mark]').map((each) => each.text())).toEqual(['stops']);
  });

  it('marks a row with the worst of its marks, and says every reason', async () => {
    const { page } = await editor([step('a', { settings: SETTINGS })], { marked: 'not full' });
    const shown = box(page, 'a').find('[data-row-mark]');
    expect(shown.text()).toBe('ignored');
    expect(shown.attributes('title')).toBe('Half of it.\nNone here.');
    expect(field(page, 'Salt').attributes('title')).toBe(
      'Salt: Off\nAdds salt.\nSalt: part. Half of it.\nSalt: ignored. None here.',
    );
  });

  it('marks each choice of a list, and the row while it has that choice', async () => {
    const { page } = await editor([step('a', { settings: SETTINGS })], { marked: 'not full' });
    await open(page, 'Dough');
    const kind = field<HTMLSelectElement>(page, 'Kind');
    expect(Array.from(kind.element.options, (option) => option.text)).toEqual([
      'wheat',
      'rye (part)',
      'spelt (stops)',
    ]);
    expect(kind.attributes('title')).toBe(
      'Kind: wheat\nrye: part. Whole kilos.\nspelt: stops. No spelt.',
    );
    const row = () => kind.element.closest('[data-row]')!;
    expect(row().querySelector('[data-row-mark]')).toBeNull();
    kind.element.focus();
    await kind.setValue('2');
    await drawn();
    expect(row().querySelector('[data-row-mark]')!.textContent).toBe('stops');
  });

  it('counts the marks on each heading and on the box, with why', async () => {
    const { page } = await editor([step('a', { settings: SETTINGS })], { marked: 'not full' });
    expect(headings(page).map((each) => each.text())).toEqual([
      'Not the default2 not full',
      'Dough2 not full',
      'Loaf3 settings',
    ]);
    expect(heading(page, 'Dough').attributes('title')).toBe(
      'Opens these settings\n1 part, 1 stops\nRye: part. Whole kilos.\nSpelt: stops. No spelt.',
    );
    const count = box(page, 'a').find('[data-choose] [data-count]');
    expect(count.text()).toBe('4 not full');
    expect(count.attributes('title')).toContain('2 part, 1 stops, 1 ignored');
    expect(box(page, 'a').find('[data-choose]').attributes('title')).toContain(
      '4 not full: 2 part',
    );
  });

  it('counts each option of a whole network once, in its groups and its rows too', () => {
    const nodes = [
      step('g', { kind: 'stage', nodes: [step('a', { settings: SETTINGS }), step('b')] }),
      step('l', {
        rows: [
          { id: 'r', label: 'Row', bypassed: false, settings: SETTINGS },
          { id: 'q', label: 'Row', bypassed: false },
        ],
      }),
      step('n', { settings: { schema: { properties: {} }, data: {} } }),
    ];
    expect(countMarks(nodes)).toEqual({ marked: 4, options: 6 });
  });

  it('names the first options of a long count, and says how many more there are', () => {
    const many = Array.from({ length: 3 }, (_, at) => ({
      id: String(at),
      label: `Option ${at}`,
      mark: mark('part', 'Half.', 'info'),
    }));
    expect(saysOf(many, 2).split('\n')).toEqual([
      '3 part',
      'Option 0: part. Half.',
      'Option 1: part. Half.',
      'And 1 more',
    ]);
  });
});

const button = (page: Page, name: string) =>
  page.find<HTMLElement>(`[data-network] button[aria-label="${name}"]`);
const focused = () => document.activeElement?.closest('[data-node]')?.getAttribute('data-node');
describe('Skip, Remove and the ways a step runs', () => {
  it('skips a node, fades it, and turns it on again', async () => {
    const { page, put } = await editor([step('a', { skippable: true, settings: SETTINGS })]);
    await button(page, 'Skip Label a').trigger('click');
    expect(page.emitted('bypass')).toEqual([['a', true]]);
    put('a', (each) => ({ ...each, bypassed: true }));
    await drawn();
    const choose = box(page, 'a').find('[data-choose]');
    expect(choose.find('.line-through').text()).toBe('Label a');
    expect(choose.classes()).toContain('opacity-50');
    expect(choose.text()).toContain('Step, skipped');
    expect(box(page, 'a').find('[data-node-settings]').classes()).toContain('opacity-50');
    await button(page, 'Turn on Label a').trigger('click');
    expect(page.emitted('bypass')?.at(-1)).toEqual(['a', false]);
  });

  it('says why a node can not be skipped or removed, and does nothing', async () => {
    const { page } = await editor([
      step('a', { skippable: true, bypassUnavailable: 'Always runs.' }),
      step('b', { skippable: true, removable: true, unavailable: 'Closed.' }),
    ]);
    for (const [name, why] of [
      ['Skip Label a', 'Always runs.'],
      ['Skip Label b', 'Closed.'],
      ['Remove Label b', 'Closed.'],
    ]) {
      expect(button(page, name!).attributes()).toMatchObject({
        'aria-disabled': 'true',
        title: why,
      });
      await button(page, name!).trigger('click');
    }
    expect(page.emitted('bypass')).toBeUndefined();
    expect(page.emitted('remove')).toBeUndefined();
  });

  it('says what a removal does, and why one node stays', async () => {
    const { page } = await editor([
      step('a', { removable: true, removeSays: 'Then b runs first.' }),
      step('b', { removable: true, removeUnavailable: 'c needs it.' }),
    ]);
    expect(button(page, 'Remove Label a').attributes('title')).toBe('Then b runs first.');
    const stays = button(page, 'Remove Label b');
    expect(stays.attributes()).toMatchObject({ 'aria-disabled': 'true', title: 'c needs it.' });
    await stays.trigger('click');
    expect(page.emitted('remove')).toBeUndefined();
  });

  it('puts the focus on the next node once the person removes one, or on the one before', async () => {
    const nodes = ['a', 'b', 'c'].map((id) => step(id, { removable: true }));
    vi.spyOn(HTMLElement.prototype, 'checkVisibility').mockReturnValue(true);
    const { page } = await editor(nodes);
    const remove = async (id: string, kept: EditorNode[]) => {
      button(page, `Remove Label ${id}`).element.focus();
      await button(page, `Remove Label ${id}`).trigger('click');
      expect(page.emitted('remove')?.at(-1)).toEqual([id]);
      // A browser takes the focus from a button as it takes the button away.
      button(page, `Remove Label ${id}`).element.blur();
      await page.setProps({ nodes: kept });
      await drawn();
    };
    await remove('b', [nodes[0]!, nodes[2]!]);
    expect(focused()).toBe('c');
    await remove('c', [nodes[0]!]);
    expect(focused()).toBe('a');
    await remove('a', []);
    expect(document.activeElement).toBe(document.body);
  });

  it('says whether the step of a node runs back, where the node does', async () => {
    const { page } = await editor([
      step('a', { runsBack: 'both' }),
      step('b', { runsBack: 'part' }),
      step('c', { runsBack: 'no' }),
      step('d'),
    ]);
    expect(page.findAll('[data-network] [data-runs-back]').map((each) => each.text())).toEqual([
      'Runs both ways',
      'Runs back in part',
      'Runs one way only',
    ]);
  });

  it('says in the tooltips of the box why the step runs as it does', async () => {
    const why = 'Row 2 is a regular expression.';
    const { page } = await editor([
      step('a', { runsBack: 'part', runsBackSays: why }),
      step('b', { runsBack: 'both' }),
      step('c', { runsBack: 'part', runsBackSays: why, unavailable: 'It is not built.' }),
    ]);
    const [says, silent] = page.findAll('[data-network] [data-runs-back]');
    expect(says!.attributes('title')).toBe(why);
    expect(silent!.attributes('title')).toBeUndefined();
    const [told, untold, unusable] = page.findAll('[data-network] [data-choose]');
    expect(told!.attributes('title')!.split('\n').at(-1)).toBe(why);
    expect(untold!.attributes('title')).not.toContain('\n');
    expect(unusable!.attributes('title')).toBe(`It is not built.\n${why}`);
  });
});

describe('what the step of a node does', () => {
  it('stands first in the tooltip of its box, also where the person cannot use it', async () => {
    const does = 'Mixes the flour with the water.';
    const { page } = await editor([
      step('a', { does }),
      step('b', { does, unavailable: 'It is not built.' }),
      step('c'),
    ]);
    const [told, unusable, silent] = page
      .findAll('[data-network] [data-choose]')
      .map((each) => each.attributes('title')!);
    expect(told!.split('\n')[0]).toBe(does);
    expect(unusable).toBe(`${does}\nIt is not built.`);
    expect(silent).not.toContain(does);
  });
});

describe('a kind with the display flag alone', () => {
  it('draws no bypass flag on a box, and an On switch on each row', async () => {
    const list = step('l', { kind: 'list', rows: [{ id: 'r', label: 'Row', bypassed: false }] });
    const { page } = await editor([step('a'), list], {
      kinds: KINDS.map((kind) => ({ ...kind, flags: 'display' as const })),
    });
    expect(button(page, 'Display Label a').exists()).toBe(true);
    expect(page.find('button[aria-label^="Bypass"]').exists()).toBe(false);
    expect(page.find('[role=switch]').attributes('aria-label')).toBe('Row: On');
  });
});

describe('a list whose kind has no flags', () => {
  const swap: NodeSettings = {
    schema: { type: 'object', properties: { to: { title: 'Put in', type: 'string' } } },
    data: { to: 'Oil' },
  };
  const list = step('l', {
    kind: 'list',
    rows: [
      { id: 'butter', label: 'Butter', bypassed: false, settings: swap },
      { id: 'milk', label: 'Milk', bypassed: true },
    ],
  });

  it('gives each row an On switch', async () => {
    const { page } = await editor([list]);
    const [butter, milk] = page.findAll<HTMLInputElement>('[role=switch]');
    expect([butter!.element.checked, milk!.element.checked]).toEqual([true, false]);
    expect(butter!.attributes('aria-label')).toBe('Butter: On');
    await butter!.setValue(false);
    expect(page.emitted('bypassRow')).toEqual([['l', 'butter', true]]);
    await page.setProps({ readOnly: 'Only to look at.' });
    expect(milk!.attributes()).toMatchObject({
      'aria-disabled': 'true',
      title: 'Only to look at.',
    });
  });

  it('opens the settings of a row, and folds them', async () => {
    const { page } = await editor([list]);
    const row = () => box(page, 'l').find('li');
    const toggle = () => row().find('[aria-expanded]');
    expect(toggle().attributes('title')).toBe('Opens the settings of this row');
    await toggle().trigger('click');
    await drawn();
    expect(toggle().attributes('title')).toBe('Folds the settings of this row');
    const to = field(page, 'Put in', 'l');
    await to.setValue('Lard');
    await to.trigger('change');
    await drawn();
    expect(page.emitted('rowSetting')).toEqual([['l', 'butter', 'to', 'Lard']]);
    await toggle().trigger('click');
    expect(box(page, 'l').find('[data-row]').exists()).toBe(false);
  });
});

/** Types in a field, and enters nothing. */
async function typeIn(into: ReturnType<typeof field<HTMLInputElement>>, text: string) {
  into.element.value = text;
  await into.trigger('input');
}

describe('the values that a person gives a row', () => {
  const PLAIN: NodeSettings = {
    schema: {
      type: 'object',
      properties: {
        count: { title: 'Count', type: 'integer', minimum: 0, maximum: 500 },
        note: { title: 'Note', type: ['string', 'null'] },
        env: { title: 'Environment', type: 'object', additionalProperties: { type: 'string' } },
        who: { title: 'Who', type: 'string', maxLength: 40 },
      },
    },
    data: { count: 7, note: null, env: { A: '1' }, who: 'Ada' },
  };
  const plain = (more: Partial<NodeSettings> = {}) =>
    editor([step('a', { settings: { ...PLAIN, ...more } })]);

  it('tells of each value that they empty', async () => {
    const { page } = await plain();
    const count = field(page, 'Count');
    await typeIn(count, '');
    await count.trigger('change');
    await box(page, 'a').findAll('[role=switch]')[0]!.setValue(false);
    await box(page, 'a').find('[aria-label="Name 1"]').setValue('');
    await drawn();
    expect(page.emitted('setting')).toEqual([
      ['a', 'count', undefined],
      ['a', 'note', undefined],
      ['a', 'env', undefined],
    ]);
  });

  it('gives a row its default again once the app holds no value for it', async () => {
    const { page } = await editor([
      step('a', { settings: { ...SETTINGS, data: { count: undefined } } }),
    ]);
    await open(page, 'Loaf');
    expect(field(page, 'Count').element.value).toBe('3');
  });

  it('keeps what they type through another draw of the row', async () => {
    const { page, put } = await plain();
    const who = field(page, 'Who');
    await typeIn(who, 'Ada and Bo');
    expect(box(page, 'a').text()).toContain('10 / 40');
    put('a', (each) => ({
      ...each,
      settings: { ...PLAIN, data: { ...PLAIN.data, count: 8 }, options: {} },
    }));
    await page.setProps({ marked: 'not full' });
    await drawn();
    expect(field(page, 'Who').element.value).toBe('Ada and Bo');
    expect(page.emitted('setting')).toBeUndefined();
    await who.trigger('change');
    await drawn();
    expect(page.emitted('setting')).toEqual([['a', 'who', 'Ada and Bo']]);
  });

  it('tells of what they typed as the box goes away, and once only', async () => {
    const { page } = await editor([step('g', { kind: 'stage' }), step('a', { settings: PLAIN })]);
    await typeIn(field(page, 'Who'), 'Bo');
    await typeIn(field(page, 'Count'), '120');
    await page.setProps({ nodes: [step('g', { kind: 'stage', nodes: [step('a')] })] });
    await drawn();
    expect(page.emitted('setting')).toEqual([
      ['a', 'count', 120],
      ['a', 'who', 'Bo'],
    ]);
  });

  it('tells of nothing for a node that is gone from the network', async () => {
    const { page } = await plain();
    await typeIn(field(page, 'Who'), 'Bo');
    await page.setProps({ nodes: [step('b')] });
    await drawn();
    expect(page.emitted('setting')).toBeUndefined();
  });

  it('tells of nothing for a text that they can no longer enter', async () => {
    const { page } = await plain();
    await typeIn(field(page, 'Who'), 'Bo');
    await page.setProps({ readOnly: 'Only to look at.' });
    await field(page, 'Who').trigger('change');
    await drawn();
    expect(page.emitted('setting')).toBeUndefined();
    expect(field(page, 'Who').element.value).toBe('Ada');
  });

  it('tells of a number once, as they enter it, and takes it back on Escape', async () => {
    const { page } = await plain();
    const count = field(page, 'Count');
    for (const typed of ['1', '12', '120']) {
      await typeIn(count, typed);
    }
    expect(page.emitted('setting')).toBeUndefined();
    await count.trigger('change');
    await drawn();
    expect(page.emitted('setting')).toEqual([['a', 'count', 120]]);
    await typeIn(count, '9');
    await count.trigger('keydown', { key: 'Escape' });
    await drawn();
    expect(count.element.value).toBe('120');
    await count.trigger('change');
    expect(page.emitted('setting')).toHaveLength(1);
  });

  it('empties a number that had no value on Escape', async () => {
    const { page } = await plain({ data: {} });
    const count = field(page, 'Count');
    await typeIn(count, '12');
    await count.trigger('keydown', { key: 'Escape' });
    await count.trigger('change');
    await drawn();
    expect(count.element.value).toBe('');
    expect(page.emitted('setting')).toBeUndefined();
  });

  it('tells of no part of a number past the limit', async () => {
    const { page } = await plain();
    const count = field(page, 'Count');
    await typeIn(count, '60');
    vi.spyOn(count.element, 'validity', 'get').mockReturnValue(
      Object.assign(Object.create(null), { valid: false, badInput: false }),
    );
    await typeIn(count, '600');
    await count.trigger('change');
    await drawn();
    expect(page.emitted('setting')).toBeUndefined();
    expect(count.element.value).toBe('7');
  });

  it('tells of no number past the limit in a window of its own', async () => {
    const { page } = await plain();
    const count = field(page, 'Count');
    await typeIn(count, '60');
    vi.spyOn(count.element, 'validity', 'get').mockReturnValue(
      Object.assign(Object.create(null), { valid: false, badInput: false }),
    );
    count.element.value = '600';
    await asForeign(() => count.element.dispatchEvent(new Event('input', { bubbles: true })));
    await count.trigger('change');
    await drawn();
    expect(page.emitted('setting')).toBeUndefined();
  });
});

const lists = (more: object): NodeSettings => ({
  schema: {
    type: 'object',
    properties: { tags: { title: 'Tags', type: 'array', items: { type: 'string' }, ...more } },
  },
  data: { tags: ['one', 'two'] },
});

describe('the rows that no control draws', () => {
  it('shows a list that only says what happens as a text', async () => {
    const { page } = await editor([step('a', { settings: lists({ readOnly: true }) })]);
    expect(box(page, 'a').find('[data-row]').text()).toBe('Tagsone, two');
    expect(box(page, 'a').find('[data-row] [title]').attributes('title')).toBe('Tags: one, two');
  });

  it('says by its name that a row can not be changed here', async () => {
    const { page } = await editor([step('a', { settings: lists({}) })]);
    expect(box(page, 'a').find('[data-row]').text()).toBe("TagsCan't be changed here");
    expect(box(page, 'a').text()).not.toContain('SERVICE');
  });

  it('names a choice whose value is empty in the tooltip', async () => {
    const kinds: NodeSettings = {
      schema: {
        type: 'object',
        properties: {
          kind: {
            title: 'Kind',
            oneOf: [
              { const: '', title: 'Any kind' },
              { const: 'rye', title: 'Rye' },
            ],
          },
        },
      },
      data: { kind: '' },
    };
    const { page } = await editor([step('a', { settings: kinds })]);
    expect(field(page, 'Kind').attributes('title')).toBe('Kind: Any kind');
  });

  it('keeps a secret value out of the tooltip', async () => {
    const secret: NodeSettings = {
      schema: { type: 'object', properties: { key: { title: 'Key', type: 'string' } } },
      uischema: {
        type: 'VerticalLayout',
        elements: [Object.assign(control('key'), { options: { format: 'password' } })],
      },
      data: { key: 'open sesame' },
    };
    const { page } = await editor([step('a', { settings: secret })]);
    expect(field(page, 'Key').attributes('title')).toBe('Key: ••••••••');
  });
});

describe('the rows of a list, and one change among many', () => {
  it('counts the marks of a folded row beside its name', async () => {
    const swaps = [
      { id: 'r', label: 'Butter', bypassed: false, settings: SETTINGS },
      { id: 'q', label: 'Milk', bypassed: false, settings: { ...SETTINGS, options: {} } },
    ];
    const { page } = await editor([step('l', { kind: 'list', rows: swaps })]);
    const listed = () => box(page, 'l').findAll('li');
    expect(listed()[0]!.find('[data-count]').exists()).toBe(false);
    await page.setProps({ marked: 'not full' });
    expect(listed()[0]!.find('[data-count]').text()).toBe('4 not full');
    for (const says of ['[aria-expanded]', '[data-count]']) {
      expect(listed()[0]!.find(says).attributes('title')).toContain('Rye: part. Whole kilos.');
    }
    expect(listed()[1]!.find('[data-count]').exists()).toBe(false);
  });

  it('draws one row again for one change among many', async () => {
    const many = Array.from({ length: 12 }, (_, at) => `row${at}`);
    const settings: NodeSettings = {
      schema: {
        type: 'object',
        properties: Object.fromEntries(
          many.map((name) => [name, { title: name, enum: ['a', 'b'], description: 'Picks.' }]),
        ),
      },
      data: Object.fromEntries(many.map((name) => [name, 'a'])),
      options: Object.fromEntries(
        many.map((name) => [
          name,
          [{ id: name, label: name, choices: ['b'], mark: mark('part', 'Half.', 'info') }],
        ]),
      ),
    };
    const redrawn = new Set<string>();
    const watching = {
      updated(this: { $el: Node }) {
        const at = this.$el instanceof Element ? this.$el : this.$el.parentElement!;
        const name = at.closest('[data-row]')?.querySelector('label')?.textContent;
        if (name !== undefined) {
          redrawn.add(name);
        }
      },
    };
    const { page } = await editor([step('a', { settings })], { marked: 'not full' }, true, [
      watching,
    ]);
    redrawn.clear();
    await field<HTMLSelectElement>(page, 'row5').setValue('1');
    await drawn();
    expect(page.emitted('setting')).toEqual([['a', 'row5', 'b']]);
    expect([...redrawn]).toEqual(['row5']);
  });
});

const option = (label: string) =>
  Array.from(document.body.querySelectorAll<HTMLElement>('[role=option]')).find((each) =>
    each.textContent.startsWith(label),
  )!;
const openLists = () => document.body.querySelectorAll('[role=listbox]').length;
async function key(target: Element, name: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
  await vi.runAllTimersAsync();
  await drawn();
}
/** Presses or lets go of the mouse on something. */
async function point(target: Element, type: 'pointerdown' | 'pointerup') {
  target.dispatchEvent(
    new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }),
  );
  await vi.runAllTimersAsync();
  await drawn();
}
/** The settings with only the salt, and a note under its row. */
const noted = (note?: string) => ({
  ...SETTINGS,
  uischema: {
    type: 'VerticalLayout',
    elements: [{ ...control('salt'), options: { note } }],
  },
});
/** The select of a row, focused, with its list open. */
async function openList(page: Page) {
  await open(page, 'Dough');
  const kind = field(page, 'Kind');
  kind.element.focus();
  await key(kind.element, 'Enter');
  return kind;
}

describe('a choice that the person can not pick', () => {
  const NO_RYE = 'No rye is left.';
  const settings: NodeSettings = {
    ...SETTINGS,
    unavailableChoices: { kind: [{ choice: 'rye', reason: NO_RYE }] },
  };
  it('stays in reach, says why, and does nothing once picked', async () => {
    const { page } = await editor([step('a', { settings })], { marked: 'not full' });
    const kind = await openList(page);
    expect(kind.attributes('role')).toBe('combobox');
    expect(kind.attributes('title')).toContain(`rye (part): ${NO_RYE}`);
    await key(option('wheat'), 'ArrowDown');
    expect(document.activeElement).toBe(option('rye'));
    expect(option('rye').getAttribute('aria-disabled')).toBe('true');
    expect(option('rye').getAttribute('aria-description')).toBe(NO_RYE);
    await key(option('rye'), 'Enter');
    expect(openLists()).toBe(1);
    expect(page.emitted('setting')).toBeUndefined();
  });

  it('leaves the other choices to pick, and the row where it is until the focus goes', async () => {
    const { page } = await editor([step('a', { settings })]);
    const kind = await openList(page);
    await key(option('wheat'), 'End');
    await key(option('spelt'), 'Enter');
    expect(page.emitted('setting')).toEqual([['a', 'kind', 'spelt']]);
    expect(openLists()).toBe(0);
    expect(names(page, 'Dough')).toEqual(['Kind', 'Cells', 'Risen']);
    expect(document.activeElement).toBe(kind.element);
    expect(kind.text()).toBe('spelt');
    await leave();
    expect(names(page, 'Not the default')).toEqual(['Kind', 'Salt']);
  });

  it('leaves the row where it is after a pick with the pointer, and the focus on its select', async () => {
    const { page } = await editor([step('a', { settings })]);
    await open(page, 'Dough');
    const kind = field(page, 'Kind');
    expect(document.activeElement).toBe(document.body);
    await point(kind.element, 'pointerdown');
    await point(kind.element, 'pointerup');
    expect(openLists()).toBe(1);
    await point(option('spelt'), 'pointerdown');
    await point(option('spelt'), 'pointerup');
    expect(page.emitted('setting')).toEqual([['a', 'kind', 'spelt']]);
    expect(openLists()).toBe(0);
    expect(names(page, 'Dough')).toEqual(['Kind', 'Cells', 'Risen']);
    expect(document.activeElement).toBe(kind.element);
    await leave();
    expect(names(page, 'Not the default')).toEqual(['Kind', 'Salt']);
  });

  it('keeps a press on its select from the network', async () => {
    const { page } = await editor([step('a', { settings })]);
    await open(page, 'Dough');
    const heard = vi.fn<(event: Event) => void>();
    page.element.addEventListener('mousedown', heard);
    await field(page, 'Kind').trigger('mousedown');
    expect(heard).not.toHaveBeenCalled();
  });

  it('shows a value that is no choice, and one that it can no longer pick', async () => {
    const none = { ...settings, data: { kind: 'oat' } };
    const { page, put } = await editor([step('a', { settings: none })]);
    expect(field(page, 'Kind').text()).toBe('oat');
    put('a', (each) => ({ ...each, settings: { ...settings, data: { kind: 'rye' } } }));
    await drawn();
    expect(field(page, 'Kind').text()).toBe('rye');
  });

  it("is the system's own select where every choice is free, or the whole row is not", async () => {
    const { page } = await editor([
      step('a', { settings: { ...settings, unavailable: { kind: 'Closed.' } } }),
      step('b', { settings: { ...settings, unavailableChoices: { kind: [] } } }),
    ]);
    for (const id of ['a', 'b']) {
      await open(page, 'Dough', id);
      expect(field(page, 'Kind', id).element.tagName).toBe('SELECT');
    }
    expect(field(page, 'Kind').attributes('title')).toBe('Closed.');
  });
});
