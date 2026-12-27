import { createAjv, RuleEffect } from '@jsonforms/core';
import type { ControlElement, JsonSchema, UISchemaElement } from '@jsonforms/core';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it, vi } from 'vitest';
import type { JsonFormsChangeEvent } from '@jsonforms/vue';
import { defineComponent, h, nextTick, ref } from 'vue';
import MagiciansJsonForms from './MagiciansJsonForms.vue';
import { sendReason } from './send-reason.ts';

const schema: JsonSchema = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    body: { type: 'string' },
    note: { type: 'string', maxLength: 5 },
    code: { type: 'string', minLength: 3 },
    stars: { type: 'integer', minimum: 0, maximum: 5 },
    price: { type: 'number' },
    pinned: { type: 'boolean' },
    color: { type: 'string', enum: ['red', 'blue'] },
    shade: { type: 'string', enum: ['red', 'blue'], readOnly: true },
    size: {
      oneOf: [
        { const: 's', title: 'Small' },
        { const: 'l', title: 'Large' },
      ],
    },
    stage: {
      readOnly: true,
      oneOf: [
        { const: 'p-1', title: 'Planning' },
        { const: 'p-2', title: 'Building' },
      ],
    },
    phase: {
      type: 'string',
      enum: ['a', 'b'],
      oneOf: [
        { const: 'a', title: 'Alpha' },
        { const: 'c', title: 'Claimed', readOnly: true, description: 'Only a claim sets it.' },
        { const: 'b', title: 'Beta' },
      ],
    },
    tags: { type: 'array', items: { type: 'string' } },
    values: { type: 'object', additionalProperties: { type: 'string' } },
  },
  required: ['title'],
};

const control = (name: string, options?: Record<string, unknown>): ControlElement => ({
  type: 'Control',
  scope: `#/properties/${name}`,
  ...(options && { options }),
});

async function mountForm(uischema: UISchemaElement, data: Record<string, unknown> = {}) {
  return mountSuspended(MagiciansJsonForms, { props: { schema, uischema, data } });
}

/** The last value the form reported through `v-model:data`. */
function lastData(form: Awaited<ReturnType<typeof mountForm>>) {
  return form.emitted<[Record<string, unknown>]>('update:data')?.at(-1)?.[0];
}

describe('MagiciansJsonForms', () => {
  it('masks a text field whose format is password, and no other', async () => {
    const masked = await mountForm(control('title', { format: 'password' }));
    expect(masked.find('input').attributes('type')).toBe('password');
    const plain = await mountForm(control('title'));
    expect(plain.find('input').attributes('type')).toBe('text');
  });

  it('shows a field fixed when given as a fact once it holds a value as the form opens', async () => {
    const given = await mountForm(control('title', { fixedWhenGiven: true }), { title: 'notes' });
    expect(given.find('input').exists()).toBe(false);
    expect(given.find('p[id*="/title"]').text()).toBe('Title: notes');
    // Left empty, it is typed, and stays open to typing once it holds a value.
    const empty = await mountForm(control('title', { fixedWhenGiven: true }));
    await empty.find('input').setValue('n');
    await nextTick();
    expect(empty.find('input').attributes('readonly')).toBeUndefined();
    expect(lastData(empty)).toEqual({ title: 'n' });
    // Without the option, a given value can be changed.
    const open = await mountForm(control('title'), { title: 'notes' });
    expect(open.find('input').element.value).toBe('notes');
  });

  it('takes names and values, masked when they are secret, and unsets when none has a name', async () => {
    const form = await mountForm(control('values', { secret: true }));
    const inputs = () => form.findAll('input');
    const button = (label: string) =>
      form.findAll('button').find((b) => (b.attributes('aria-label') ?? b.text()) === label);
    expect(inputs().map((input) => input.attributes('type'))).toEqual(['text', 'password']);
    await inputs()[0]?.setValue('token');
    await inputs()[1]?.setValue('abc');
    await nextTick();
    expect(lastData(form)).toEqual({ values: { token: 'abc' } });
    await button('Add another value')?.trigger('click');
    expect(inputs()).toHaveLength(4);
    await inputs()[2]?.setValue('user');
    await nextTick();
    expect(lastData(form)).toEqual({ values: { token: 'abc', user: '' } });
    await button('Remove value 2')?.trigger('click');
    await nextTick();
    expect(lastData(form)).toEqual({ values: { token: 'abc' } });
    await button('Remove value 1')?.trigger('click');
    await nextTick();
    expect(inputs()).toHaveLength(2);
    expect(lastData(form)).toEqual({});
  });

  it('refuses a name that an earlier row has, and loses neither value', async () => {
    const form = await mountForm(control('values'), { title: 'x', values: { A: '1' } });
    const inputs = () => form.findAll('input');
    const reason = () => form.emitted<[string | undefined]>('update:reason')?.at(-1)?.[0];
    const errors = () => form.emitted<[unknown[]]>('update:errors')?.at(-1)?.[0];
    const taken = 'Value 2 needs another name: value 1 has the name A';
    await form.findAll('button').at(-1)?.trigger('click');
    await inputs()[2]?.setValue('A');
    await inputs()[3]?.setValue('2');
    await nextTick();
    expect(lastData(form)).toEqual({ title: 'x', values: { A: '1' } });
    expect(form.text()).toContain(taken);
    expect(inputs().map((input) => input.attributes('aria-invalid'))).toEqual([
      'false',
      'false',
      'true',
      'false',
    ]);
    expect(errors()).toMatchObject([{ instancePath: '/values', message: taken }]);
    expect(reason()).toBe(taken);
    // A name of its own frees the form, and the row's value joins the data.
    await inputs()[2]?.setValue('B');
    await nextTick();
    expect(lastData(form)).toEqual({ title: 'x', values: { A: '1', B: '2' } });
    expect(form.text()).not.toContain('needs another name');
    expect(errors()).toEqual([]);
    expect(reason()).toBeUndefined();
  });

  it('takes the later value once the earlier row with its name goes', async () => {
    const form = await mountForm(control('values'), { values: { A: '1' } });
    await form.findAll('button').at(-1)?.trigger('click');
    await form.findAll('input')[2]?.setValue('A');
    await form.findAll('input')[3]?.setValue('2');
    await form.find('button[aria-label="Remove value 1"]').trigger('click');
    await nextTick();
    expect(lastData(form)).toEqual({ values: { A: '2' } });
    expect(form.text()).not.toContain('needs another name');
  });

  it('forgets a taken name once its field leaves the form', async () => {
    const form = await mountForm(control('values'), { values: { A: '1' } });
    await form.findAll('button').at(-1)?.trigger('click');
    await form.findAll('input')[2]?.setValue('A');
    await nextTick();
    const reason = () => form.emitted<[string | undefined]>('update:reason')?.at(-1)?.[0];
    expect(reason()).toContain('needs another name');
    await form.setProps({ uischema: control('body') });
    await nextTick();
    expect(reason()).toBeUndefined();
  });

  it('says what its buttons do, and why they cannot while the form is read-only', async () => {
    const props = { schema, uischema: control('values'), data: {} };
    const open = await mountSuspended(MagiciansJsonForms, { props });
    const buttons = () => open.findAll('button').map((b) => b.attributes());
    expect(buttons().map(({ title }) => title)).toEqual(['Removes value 1', undefined]);
    const locked = await mountSuspended(MagiciansJsonForms, {
      props: { ...props, disabled: true },
    });
    const reasons = locked.findAll('button').map((b) => b.attributes());
    expect(reasons).toMatchObject([
      { 'aria-disabled': 'true', title: "You can't change this field now" },
      { 'aria-disabled': 'true', title: "You can't change this field now" },
    ]);
  });

  it('shows the values it was given, in the open when they are not secret', async () => {
    const form = await mountForm(control('values'), { values: { region: 'eu' } });
    const inputs = form.findAll('input');
    expect(inputs.map((input) => input.attributes('type'))).toEqual(['text', 'text']);
    expect(inputs[1]?.element).toHaveProperty('value', 'eu');
  });

  it('renders text, multi-line, number, boolean and both enum controls', async () => {
    const form = await mountForm(
      {
        type: 'VerticalLayout',
        elements: [
          control('title'),
          control('body', { multi: true }),
          control('stars'),
          control('price'),
          control('pinned'),
          control('color'),
          control('size'),
        ],
      },
      { title: 'Hello', stars: 3, pinned: true, color: 'red', size: 's' },
    );
    expect(form.find('input[id*="/title"]').element).toHaveProperty('value', 'Hello');
    expect(form.find('textarea').exists()).toBe(true);
    expect(form.text()).toContain('Stars');
    expect(form.find('[role="switch"]').attributes('aria-checked')).toBe('true');
    expect(form.text()).toContain('Small');
    expect(form.text()).toContain('red');
  });

  it('shows a read-only reference as a fact with its label, and its value in the title', async () => {
    const form = await mountForm(control('stage'), { stage: 'p-2' });
    expect(form.findComponent({ name: 'USelect' }).exists()).toBe(false);
    const shown = form.find('p[id*="/stage"]');
    expect(shown.text()).toBe('Stage: Building');
    expect(shown.attributes('title')).toBe('p-2');
  });

  it('shows a read-only value that is not one of its options as it is', async () => {
    const form = await mountForm(control('stage'), { stage: 'p-9' });
    expect(form.find('p[id*="/stage"]').text()).toBe('Stage: p-9');
  });

  it('shows a value it opens with that is no choice by its label and why, and sends nothing for it until a choice', async () => {
    const form = await mountForm(control('phase'), { phase: 'c' });
    await nextTick();
    expect(lastData(form)).toEqual({});
    const select = form.findComponent({ name: 'USelect' });
    expect(select.props('items')).toEqual([
      { label: 'Alpha', value: 'a' },
      { label: 'Beta', value: 'b' },
    ]);
    expect(select.props('placeholder')).toBe('Claimed');
    expect(form.find('[role="combobox"]').attributes('title')).toBe('Only a claim sets it.');
    select.vm.$emit('update:modelValue', 'b');
    await nextTick();
    expect(lastData(form)).toEqual({ phase: 'b' });
    expect(select.props('placeholder')).toBeUndefined();
    expect(form.find('[role="combobox"]').attributes('title')).toBeUndefined();
  });

  it('shows a value it opens with that no option has as it is, and sends nothing for it', async () => {
    const form = await mountForm(control('color'), { color: 'green' });
    await nextTick();
    expect(lastData(form)).toEqual({});
    const select = form.findComponent({ name: 'USelect' });
    expect(select.props('placeholder')).toBe('green');
    expect(form.find('[role="combobox"]').attributes('title')).toBeUndefined();
  });

  it('shows a labelled choice by its label, with nothing to send changed', async () => {
    const form = await mountForm(control('phase'), { phase: 'a' });
    await nextTick();
    const sent = form.emitted<[Record<string, unknown>]>('update:data')!;
    expect(sent.length).toBeGreaterThan(0);
    expect(sent.map(([data]) => data.phase)).toEqual(sent.map(() => 'a'));
    expect(form.find('[role="combobox"] [data-slot="value"]').text()).toBe('Alpha');
    expect(form.findComponent({ name: 'USelect' }).props('placeholder')).toBeUndefined();
  });

  it('keeps a choice a select while the whole form is read-only', async () => {
    const form = await mountSuspended(MagiciansJsonForms, {
      props: { schema, uischema: control('size'), data: { size: 's' }, disabled: true },
    });
    expect(form.findComponent({ name: 'USelect' }).props('disabled')).toBe(true);
  });

  it('counts what a field with a maxLength holds, in code points, and says when it is too long', async () => {
    const form = await mountForm(control('note'));
    const count = () => form.find('[data-slot="trailing"] span');
    expect(count().text()).toBe('0 / 5');
    await form.find('input').setValue('ab👍🏽');
    expect(count().text()).toBe('4 / 5');
    expect(count().classes()).toContain('text-muted');
    expect(form.emitted<[string | undefined]>('update:reason')?.at(-1)?.[0]).toBeUndefined();
    await form.find('input').setValue('abcdef');
    await nextTick();
    expect(count().text()).toBe('6 / 5');
    expect(count().classes()).toContain('text-error');
    expect(form.emitted<[string | undefined]>('update:reason')?.at(-1)?.[0]).toBe(
      'Up to 5 characters',
    );
  });

  it('gives its reason with the errors of the same change, to a parent that holds both', async () => {
    const said: [number | undefined, string | undefined][] = [];
    const errors = ref<JsonFormsChangeEvent['errors']>([]);
    const reason = ref<string>();
    const form = { schema, uischema: control('note'), data: { title: 'Groceries' } };
    const parent = await mountSuspended(
      defineComponent(
        () => () =>
          h(MagiciansJsonForms, {
            ...form,
            errors: errors.value,
            reason: reason.value,
            'onUpdate:errors': (now) => (errors.value = now),
            'onUpdate:reason': (now) => (reason.value = now),
          }),
      ),
    );
    for (const text of ['abcdef', 'abc']) {
      await parent.find('input').setValue(text);
      await nextTick();
      said.push([errors.value?.length, reason.value]);
    }
    expect(said).toEqual([
      [1, 'Up to 5 characters'],
      [0, undefined],
    ]);
  });

  it('counts in a multi-line field too, and not in a field without a maxLength', async () => {
    const counted = await mountForm(control('note', { multi: true }), { note: 'abc' });
    expect(counted.find('[data-slot="trailing"]').text()).toBe('3 / 5');
    const empty = await mountForm(control('note', { multi: true }));
    expect(empty.find('[data-slot="trailing"]').text()).toBe('0 / 5');
    const plain = await mountForm(control('title'));
    expect(plain.find('[data-slot="trailing"]').exists()).toBe(false);
  });

  it("gives the first error's reason that has words, and none when no error has them", async () => {
    const elements = [control('title'), control('code'), control('note')];
    const form = await mountForm({ type: 'VerticalLayout', elements }, { code: 'ab' });
    const reason = () => form.emitted<[string | undefined]>('update:reason')?.at(-1)?.[0];
    expect(reason()).toBe('At least 3 characters');
    await form.find('input[id*="/code"]').setValue('abcd');
    await nextTick();
    expect(reason()).toBeUndefined();
  });

  it('compiles no schema with NoValidation, so it works where Ajv cannot compile one', async () => {
    const compile = vi.spyOn(Object.getPrototypeOf(createAjv()), 'compile');
    try {
      await mountForm(control('note'));
      expect(compile).toHaveBeenCalled();
      compile.mockReset().mockImplementation(() => {
        throw new EvalError('Refused to evaluate a string as JavaScript');
      });
      const form = await mountSuspended(MagiciansJsonForms, {
        props: { schema, uischema: control('note'), data: {}, validationMode: 'NoValidation' },
      });
      await form.find('input').setValue('abcdef');
      await nextTick();
      expect(compile).not.toHaveBeenCalled();
      expect(lastData(form)).toEqual({ note: 'abcdef' });
      expect(form.emitted<[string | undefined]>('update:reason')?.at(-1)?.[0]).toBeUndefined();
    } finally {
      compile.mockRestore();
    }
  });

  it('reports typed values, and an emptied text field as unset', async () => {
    const form = await mountForm(
      {
        type: 'VerticalLayout',
        elements: [control('title'), control('body', { multi: true }), control('pinned')],
      },
      { title: 'Hello' },
    );
    await form.find('textarea').setValue('Some text');
    await form.find('[role="switch"]').trigger('click');
    await form.find('input[id*="/title"]').setValue('');
    await nextTick();
    expect(lastData(form)).toEqual({ body: 'Some text', pinned: true });
    expect(form.emitted<[unknown[]]>('update:errors')?.at(-1)?.[0]).toHaveLength(1);
    expect(form.text()).toContain('is a required property');
  });

  it('reports number changes and selections', async () => {
    const form = await mountForm(
      {
        type: 'HorizontalLayout',
        elements: [control('stars'), control('price'), control('color'), control('size')],
      },
      {},
    );
    const numbers = form.findAllComponents({ name: 'UInputNumber' });
    numbers[0]?.vm.$emit('update:modelValue', 4);
    numbers[1]?.vm.$emit('update:modelValue', null);
    const selects = form.findAllComponents({ name: 'USelect' });
    selects[0]?.vm.$emit('update:modelValue', 'blue');
    selects[1]?.vm.$emit('update:modelValue', 'l');
    await nextTick();
    expect(lastData(form)).toEqual({ stars: 4, color: 'blue', size: 'l' });
  });

  it('renders a Group with its label, and a Label', async () => {
    const form = await mountForm({
      type: 'Group',
      label: 'Basics',
      elements: [{ type: 'Label', text: 'Start here.' }, control('title')],
    });
    expect(form.find('legend').text()).toBe('Basics');
    expect(form.text()).toContain('Start here.');
  });

  it('gives a Label in a row its share of the row, as each control has', async () => {
    const form = await mountForm({
      type: 'HorizontalLayout',
      elements: [{ type: 'Label', text: 'Beside the title.' }, control('title')],
    });
    expect(form.find('p.flex-1').text()).toBe('Beside the title.');
  });

  it('shows a code Label as written, to copy', async () => {
    const text = '{\n  "Version": "2012-10-17"\n}';
    const form = await mountForm({ type: 'Label', text, options: { code: true } });
    expect(form.find('pre code').text()).toBe(text);
  });

  it('shows a notice for a field it cannot render yet', async () => {
    const form = await mountForm(control('tags'));
    expect(form.text()).toContain("This field can't be filled in here: tags");
  });

  it('names a field it cannot render yet by its label, when it has one', async () => {
    const labelled: ControlElement = { type: 'Control', scope: '#/properties/tags', label: 'Tags' };
    const form = await mountForm(labelled);
    expect(form.text()).toContain("This field can't be filled in here: Tags");
  });

  it('shows a read-only plain enum as its value, and an unset read-only one as not set', async () => {
    const shade = await mountForm(control('shade'), { shade: 'red' });
    expect(shade.findComponent({ name: 'USelect' }).exists()).toBe(false);
    expect(shade.find('p[title="red"]').text()).toBe('Shade: red');
    const unset = await mountForm(control('stage'));
    expect(unset.find('p[title=""]').text()).toBe('Stage: Not set');
  });

  it('shows a notice naming the element type when it has no scope', async () => {
    const form = await mountForm({ type: 'ListWithDetail' });
    expect(form.text()).toContain("This field can't be filled in here: ListWithDetail");
  });

  it('renders nothing for hidden elements', async () => {
    const hidden: Pick<UISchemaElement, 'rule'> = {
      rule: { effect: RuleEffect.HIDE, condition: { scope: '#', schema: {} } },
    };
    const form = await mountForm({
      type: 'VerticalLayout',
      elements: [
        { ...control('title'), ...hidden },
        { ...control('body', { multi: true }), ...hidden },
        { ...control('stars'), ...hidden },
        { ...control('pinned'), ...hidden },
        { ...control('color'), ...hidden },
        { ...control('size'), ...hidden },
        { type: 'Label', text: 'Hidden label', ...hidden },
        { type: 'Group', label: 'Hidden group', elements: [], ...hidden },
        {
          type: 'Categorization',
          elements: [{ type: 'Category', label: 'Hidden step', elements: [] }],
          ...hidden,
        },
      ],
    });
    expect(form.find('fieldset').text()).toBe('');
  });

  it('steps through a Categorization one Category at a time', async () => {
    const form = await mountForm({
      type: 'Categorization',
      elements: [
        { type: 'Category', label: 'Name', elements: [control('title')] },
        { type: 'Category', label: 'Details', elements: [control('pinned')] },
        { type: 'Category', label: 'Colour', elements: [control('color')] },
      ],
    });
    const button = (label: string) => form.findAll('button').find((b) => b.text() === label);
    const stepButtons = () => form.findAll('ol button');
    /** Each step's button: its number and title, its tooltip, whether it is current or disabled. */
    const steps = () =>
      stepButtons().map((step) => [
        step
          .findAll('span')
          .map((part) => part.text())
          .join(' '),
        step.attributes('title'),
        step.attributes('aria-current'),
        step.attributes('aria-disabled') ?? step.attributes('disabled'),
      ]);
    expect(steps()).toEqual([
      ['1 Name', 'Name is open', 'step', undefined],
      ['2 Details', 'Goes to Details', undefined, undefined],
      ['3 Colour', 'Goes to Colour', undefined, undefined],
    ]);
    expect(form.find('input[id*="/title"]').exists()).toBe(true);
    expect(button('Back')?.attributes()).toMatchObject({
      'aria-disabled': 'true',
      title: 'This is the first step',
    });
    expect(button('Next')?.attributes('title')).toBe('Goes on to Details');
    // Every step is open to a click, however far it is from the step that shows.
    await stepButtons()[2]?.trigger('click');
    expect(stepButtons()[2]?.attributes('aria-current')).toBe('step');
    expect(form.find('input[id*="/title"]').exists()).toBe(false);
    expect(button('Next')).toBeUndefined();
    await stepButtons()[0]?.trigger('click');
    await button('Next')?.trigger('click');
    expect(steps()).toEqual([
      ['1 Name', 'Goes to Name', undefined, undefined],
      ['2 Details', 'Details is open', 'step', undefined],
      ['3 Colour', 'Goes to Colour', undefined, undefined],
    ]);
    expect(form.find('input[id*="/title"]').exists()).toBe(false);
    expect(form.find('[role="switch"]').exists()).toBe(true);
    expect(button('Back')?.attributes('title')).toBe('Goes back to Name');
    expect(button('Back')?.attributes('aria-disabled')).toBeUndefined();
    await stepButtons()[2]?.trigger('click');
    expect(button('Next')).toBeUndefined();
    expect(stepButtons()[2]?.attributes('aria-current')).toBe('step');
    await button('Back')?.trigger('click');
    expect(form.find('[role="switch"]').exists()).toBe(true);
    await stepButtons()[0]?.trigger('click');
    expect(form.find('input[id*="/title"]').exists()).toBe(true);
    await button('Back')?.trigger('click');
    expect(form.find('input[id*="/title"]').exists()).toBe(true);
  });

  it('opens on the last step when the wizard is already set up', async () => {
    const form = await mountSuspended(MagiciansJsonForms, {
      props: {
        schema,
        data: {},
        lastStep: true,
        uischema: {
          type: 'Categorization',
          elements: [
            { type: 'Category', label: 'Name', elements: [control('title')] },
            { type: 'Category', label: 'Details', elements: [control('pinned')] },
          ],
        },
      },
    });
    expect(form.find('input[id*="/title"]').exists()).toBe(false);
    expect(form.find('[role="switch"]').exists()).toBe(true);
  });

  it("asks `words` for each step's and field's words by its i18n key, keeping its own when none", async () => {
    const asked: string[] = [];
    const held: Record<string, string> = { 'steps.name.label': 'Your name' };
    const form = await mountSuspended(MagiciansJsonForms, {
      props: {
        schema,
        data: {},
        words: (key: string) => {
          asked.push(key);
          return held[key];
        },
        uischema: {
          type: 'Categorization',
          elements: [
            {
              type: 'Category',
              label: 'steps.name',
              i18n: 'steps.name',
              elements: [{ ...control('title'), i18n: 'steps.name.title' }],
            },
            { type: 'Category', label: 'Details', elements: [control('pinned')] },
          ],
        },
      },
    });
    expect(form.find('ol').text()).toContain('Your name');
    expect(form.find('ol').text()).toContain('Details');
    expect(asked).toContain('steps.name.label');
    expect(asked).toContain('steps.name.title.label');
  });

  it('renders nothing for a Categorization with no visible Category', async () => {
    const form = await mountForm({ type: 'Categorization', elements: [] });
    expect(form.find('input').exists()).toBe(false);
  });
});

describe('MagiciansJsonForms, for a field that may be null', () => {
  /** Shaped as zod's `.nullable()` and JSON Schema's `type: [..., 'null']` write them. */
  const nullables: JsonSchema = {
    type: 'object',
    properties: {
      issue: {
        anyOf: [
          { type: 'string', pattern: '^[a-z]+#[0-9]+$', description: 'repo#123' },
          { type: 'null' },
        ],
      },
      due: { type: ['integer', 'null'], description: 'Days left' },
      done: { anyOf: [{ type: 'boolean' }, { type: 'null' }] },
      tags: { anyOf: [{ type: 'array', items: { type: 'string' } }, { type: 'null' }] },
      shape: { type: ['object', 'null'] },
      either: { anyOf: [{ type: 'string' }, { type: 'integer' }] },
    },
    required: ['issue'],
  };
  const mountNullable = (uischema: UISchemaElement, data: Record<string, unknown> = {}) =>
    mountSuspended(MagiciansJsonForms, { props: { schema: nullables, uischema, data } });

  it('sets a value, clears it to null with None, and unsets it when None goes off', async () => {
    const form = await mountNullable(control('issue', { placeholder: 'repo#1' }));
    const input = () => form.find('input');
    const none = () => form.find('[role="switch"]');
    expect(form.text()).toContain('repo#123');
    expect(input().attributes('placeholder')).toBe('repo#1');
    expect(form.find(`label[for="${input().attributes('id')}"]`).text()).toBe('Issue');
    expect(none().attributes('aria-checked')).toBe('false');
    expect(none().element.closest('[title]')?.getAttribute('title')).toBe(
      'Send no value: it clears the field',
    );
    await input().setValue('notes');
    await nextTick();
    expect(lastData(form)).toEqual({ issue: 'notes' });
    expect(form.text().match(/must match pattern/g)).toHaveLength(1);
    await input().setValue('notes#3');
    await nextTick();
    expect(lastData(form)).toEqual({ issue: 'notes#3' });
    await none().trigger('click');
    await nextTick();
    expect(lastData(form)).toEqual({ issue: null });
    expect(none().attributes('aria-checked')).toBe('true');
    expect(input().attributes('disabled')).toBeDefined();
    expect(input().element.closest('[title]')?.getAttribute('title')).toBe(
      'None is on: turn it off to give a value',
    );
    await none().trigger('click');
    await nextTick();
    expect(lastData(form)).toEqual({});
    expect(input().attributes('disabled')).toBeUndefined();
    expect(form.text().match(/is a required property/g)).toHaveLength(1);
  });

  it('shows a null number as None, and a nullable boolean as its switch beside None', async () => {
    const form = await mountNullable(
      { type: 'VerticalLayout', elements: [control('due'), control('done')] },
      { due: null, done: true },
    );
    const switches = form.findAll('[role="switch"]');
    expect(form.text().match(/Days left/g)).toHaveLength(1);
    expect(switches.map((s) => s.attributes('aria-checked'))).toEqual(['true', 'true', 'false']);
    expect(form.findComponent({ name: 'UInputNumber' }).props('disabled')).toBe(true);
    await switches[0]?.trigger('click');
    await switches[2]?.trigger('click');
    await nextTick();
    expect(lastData(form)).toEqual({ done: null });
  });

  it('still shows the notice for a nullable list or object, and a union of two types', async () => {
    const form = await mountNullable({
      type: 'VerticalLayout',
      elements: [control('tags'), control('shape'), control('either')],
    });
    expect(form.text().match(/This field can't be filled in here/g)).toHaveLength(3);
  });

  it('renders nothing for a hidden nullable field', async () => {
    const hidden: Pick<UISchemaElement, 'rule'> = {
      rule: { effect: RuleEffect.HIDE, condition: { scope: '#', schema: {} } },
    };
    const form = await mountNullable({ ...control('issue'), ...hidden });
    expect(form.find('[role="switch"]').exists()).toBe(false);
  });
});

describe('sendReason()', () => {
  it('gives none when there are no errors', () => {
    expect(sendReason(undefined)).toBeUndefined();
  });

  it.each([
    ['minLength', 1, 'At least 1 character'],
    ['minLength', 2, 'At least 2 characters'],
    ['maxLength', 1, 'Up to 1 character'],
    ['maxLength', 2, 'Up to 2 characters'],
  ])('says a %s of %i in words', (keyword, limit, said) => {
    expect(sendReason([{ instancePath: '', keyword, params: { limit }, schemaPath: '' }])).toBe(
      said,
    );
  });
});
