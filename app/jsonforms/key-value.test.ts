import { RuleEffect } from '@jsonforms/core';
import type { ControlElement, JsonSchema, UISchemaElement } from '@jsonforms/core';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WizardQuery } from './ask-when.ts';
import MagiciansJsonForms from './MagiciansJsonForms.vue';

const names = { type: 'object', additionalProperties: { type: 'string' } };
const schema: JsonSchema = {
  type: 'object',
  properties: {
    kind: { type: 'string' },
    values: { ...names, description: 'Sets what it reads', minProperties: 1 },
    labels: names,
  },
};
const control = (name: string, more: Partial<ControlElement> = {}): ControlElement => ({
  type: 'Control',
  scope: `#/properties/${name}`,
  ...more,
});
const steps = (...elements: UISchemaElement[]) => ({
  type: 'Categorization',
  elements: elements.map((element, index) => ({
    type: 'Category',
    label: `Step ${index + 1}`,
    elements: [element],
  })),
});
/** Hides what holds it while the kind is `none`. */
const hiddenByKind = {
  rule: {
    effect: RuleEffect.HIDE,
    condition: { scope: '#/properties/kind', schema: { const: 'none' } },
  },
};
const TAKEN = 'Value 2 needs another name: value 1 has the name A';

type Props = InstanceType<typeof MagiciansJsonForms>['$props'];
let unmount = () => {};
afterEach(() => unmount());

/** Mounts a form, and gives what a person does in it and what it reports. */
async function mountForm(uischema: UISchemaElement, more: Partial<Props> = {}) {
  const form = await mountSuspended(MagiciansJsonForms, {
    props: { schema, uischema, data: { values: { A: '1' } }, ...more },
    attachTo: document.body,
  });
  unmount = () => form.unmount();
  const last = (event: string) => form.emitted<[unknown]>(event)?.at(-1)?.[0];
  return {
    form,
    data: () => last('update:data'),
    reason: () => last('update:reason'),
    /** What the name and value inputs hold, row by row. */
    held: () =>
      form
        .findAll<HTMLInputElement>('input[aria-label^="Name"], input[aria-label^="Value"]')
        .map((input) => input.element.value),
    press: async (label: string) => {
      await form
        .findAll('button')
        .find((button) => button.text() === label)
        ?.trigger('click');
      await flushPromises();
    },
    type: async (label: string, text: string) => {
      await form.find(`input[aria-label="${label}"]`).setValue(text);
      await flushPromises();
    },
  };
}
type Form = Awaited<ReturnType<typeof mountForm>>;

/** Adds a second row with the name of the first. */
async function takeName({ press, type }: Form) {
  await press('Add another value');
  await type('Name 2', 'A');
  await type('Value 2', '2');
}

describe('the rows of a key and value field', () => {
  it('stay with their error when the person goes on a step and back', async () => {
    const form = await mountForm(steps(control('values'), control('kind')));
    await takeName(form);
    await form.press('Next');
    expect(form.reason()).toBe(TAKEN);
    await form.press('Back');
    expect(form.held()).toEqual(['A', '1', 'A', '2']);
    expect(form.form.text()).toContain(TAKEN);
    // A row added after the way back is a row of its own.
    await form.press('Add another value');
    await form.type('Name 3', 'C');
    expect(form.held()).toEqual(['A', '1', 'A', '2', 'C', '']);
    await form.type('Name 2', 'B');
    expect(form.reason()).toBeUndefined();
    expect(form.data()).toEqual({ values: { A: '1', B: '2', C: '' } });
  });

  it('stay with their error when the form takes a new layout that still has the field', async () => {
    const form = await mountForm(control('values'));
    await takeName(form);
    const elements = [control('kind'), control('values')];
    await form.form.setProps({ uischema: { type: 'VerticalLayout', elements } });
    expect(form.form.find('input[id*="/kind"]').exists()).toBe(true);
    expect(form.held()).toEqual(['A', '1', 'A', '2']);
    expect(form.reason()).toBe(TAKEN);
  });

  it('start again from the data when the page changed it on another step', async () => {
    const form = await mountForm(steps(control('values'), control('kind')));
    await takeName(form);
    await form.press('Next');
    await form.form.setProps({ data: { values: { Z: '9' } } });
    await form.press('Back');
    expect(form.held()).toEqual(['Z', '9']);
    expect(form.reason()).toBeUndefined();
  });

  it('stay fields after a step and back, where a link could have filled them in', async () => {
    const given = control('values', { options: { fixedWhenGiven: true } });
    const form = await mountForm(steps(given, control('kind')), { data: {} });
    await form.type('Name 1', 'A');
    await form.press('Next');
    await form.press('Back');
    expect(form.held()).toEqual(['A', '']);
  });

  it('stay while a query asks again, and go when the form no longer asks', async () => {
    const askQuery = vi.fn<WizardQuery>(async (_query, { kind }) =>
      kind === 'none' ? { needed: false } : { needed: true, reason: 'It needs them' },
    );
    const askWhen = { query: 'needs', from: ['kind'], checking: 'Checking...' };
    const elements = [control('kind'), control('values', { options: { askWhen } })];
    const form = await mountForm(
      { type: 'VerticalLayout', elements },
      {
        askQuery,
        data: { kind: 'a', values: { A: '1' } },
      },
    );
    await flushPromises();
    await takeName(form);
    const kind = form.form.find('input[id*="/kind"]');
    await kind.setValue('b');
    await flushPromises();
    expect(askQuery).toHaveBeenLastCalledWith('needs', { kind: 'b' });
    expect(form.held()).toEqual(['A', '1', 'A', '2']);
    expect(form.reason()).toBe(TAKEN);
    await kind.setValue('none');
    await flushPromises();
    expect(form.reason()).toBeUndefined();
    await kind.setValue('a');
    await flushPromises();
    expect(form.held()).toEqual(['', '']);
  });

  it('belong to one field, though the next step has another at the same place', async () => {
    const form = await mountForm(steps(control('values'), control('labels')));
    await takeName(form);
    await form.press('Next');
    expect(form.held()).toEqual(['', '']);
    await form.type('Name 1', 'L');
    await form.press('Back');
    expect(form.held()).toEqual(['A', '1', 'A', '2']);
    await form.type('Name 2', 'B');
    expect(form.reason()).toBeUndefined();
    expect(form.data()).toEqual({ values: { A: '1', B: '2' }, labels: { L: '' } });
  });

  it.each([
    ['the field', [control('kind'), control('values', hiddenByKind)]],
    [
      'the group around it',
      [control('kind'), { type: 'Group', elements: [control('values')], ...hiddenByKind }],
    ],
  ])('report no error while a rule hides %s', async (_what, elements) => {
    const form = await mountForm({ type: 'VerticalLayout', elements });
    await takeName(form);
    expect(form.reason()).toBe(TAKEN);
    await form.form.find('input[id*="/kind"]').setValue('none');
    await flushPromises();
    expect(form.reason()).toBeUndefined();
    await form.form.find('input[id*="/kind"]').setValue('some');
    await flushPromises();
    expect(form.reason()).toBe(TAKEN);
    expect(form.held()).toEqual(['A', '1', 'A', '2']);
  });

  it('report a taken name in a form whose layout JSON Forms makes', async () => {
    const form = await mountForm(control('values'), { uischema: undefined });
    const add = form.form.findAll('button').find((b) => b.text() === 'Add another value');
    await add?.trigger('click');
    await form.type('Name 2', 'A');
    expect(form.reason()).toBe(TAKEN);
  });

  it('show an error on a value with no name, which the form cannot send', async () => {
    const form = await mountForm(control('values'));
    await form.press('Add another value');
    expect(form.reason()).toBeUndefined();
    await form.type('Value 2', '2');
    expect(form.data()).toEqual({ values: { A: '1' } });
    expect(form.reason()).toBe('Value 2 needs a name');
    expect(form.form.text()).toContain('Value 2 needs a name');
    await form.type('Name 2', 'B');
    expect(form.reason()).toBeUndefined();
    expect(form.data()).toEqual({ values: { A: '1', B: '2' } });
  });
});

/** The text of each element that `ids` names. */
const said = (ids: string | undefined) =>
  (ids ?? '')
    .split(' ')
    .flatMap((id) => document.querySelector(`[id="${id}"]`)?.textContent?.trim() ?? []);

describe('what a screen reader hears of a key and value field', () => {
  it.each([[false], [true]])(
    'groups the rows under the label, description and error (native: %s)',
    async (native) => {
      const { form, press, type } = await mountForm(control('values'), {
        native,
        data: { values: {} },
      });
      const group = form.find('[role="group"]');
      expect(said(group.attributes('aria-labelledby'))).toEqual(['Values']);
      // The label names the group, and leads to none of its inputs.
      expect(form.find('label').attributes('for')).toBeUndefined();
      const [error, ...rest] = said(group.attributes('aria-describedby')).toSorted((a, b) =>
        a.localeCompare(b),
      );
      expect(error).toContain('must NOT have fewer than 1 properties');
      expect(rest).toEqual(['Sets what it reads']);
      const name = (row: number) => form.find(`input[aria-label="Name ${row}"]`);
      expect(name(1).attributes('aria-invalid')).toBe('true');
      await type('Name 1', 'A');
      expect(name(1).attributes('aria-invalid')).toBe('false');
      expect(name(1).attributes('aria-describedby')).toBeUndefined();
      expect(said(group.attributes('aria-describedby'))).toEqual(['Sets what it reads']);
      await press('Add another value');
      await type('Name 2', 'A');
      expect(name(2).attributes('aria-invalid')).toBe('true');
      expect(said(name(2).attributes('aria-describedby'))).toEqual([TAKEN]);
    },
  );
});
