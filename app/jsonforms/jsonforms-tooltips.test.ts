import type { JsonSchema, UISchemaElement } from '@jsonforms/core';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { assert, describe, expect, it } from 'vitest';
import MagiciansJsonForms from './MagiciansJsonForms.vue';
import { LOCKED } from './locked.ts';
import { DECIMAL_STEP } from './number-step.ts';

const NONE_ON = 'None is on: turn it off to give a value';

const schema: JsonSchema = {
  type: 'object',
  properties: {
    stars: { type: 'integer', minimum: 0, maximum: 5, description: 'Rates it out of 5' },
    price: { type: 'number', description: 'Sets what it costs' },
    pinned: { type: 'boolean', description: 'Keeps it at the top of the list' },
    color: { type: 'string', enum: ['red', 'blue'], description: 'Colours its row' },
    size: {
      description: 'Sets how much room it takes',
      oneOf: [
        { const: 1, title: 'Small' },
        { const: 2, title: 'Large' },
      ],
    },
    due: { anyOf: [{ type: 'integer', description: 'Sets the days left' }, { type: 'null' }] },
  },
};

const uischema: UISchemaElement = {
  type: 'VerticalLayout',
  elements: ['stars', 'price', 'pinned', 'color', 'size', 'due'].map((name) => ({
    type: 'Control',
    scope: `#/properties/${name}`,
  })),
};

const mountForm = (data: Record<string, unknown>, more: { disabled?: boolean; native?: boolean }) =>
  mountSuspended(MagiciansJsonForms, { props: { schema, uischema, data, ...more } });

type Form = Awaited<ReturnType<typeof mountForm>>;

/** The tooltip of each element that `selector` finds, in order. */
const titles = (form: Form, selector: string) =>
  form.findAll(selector).map((found) => found.attributes('title'));

describe("MagiciansJsonForms, the tooltips of Nuxt UI's controls", () => {
  it("says what each control does, in the field's own description", async () => {
    const form = await mountForm({ stars: 3, price: 2, pinned: true, color: 'red', size: 1 }, {});
    expect(titles(form, 'input[inputmode]')).toEqual([
      'Rates it out of 5',
      'Sets what it costs',
      'Sets the days left',
    ]);
    expect(titles(form, '[role=switch]')).toEqual([
      'Keeps it at the top of the list',
      'Send no value: it clears the field',
    ]);
    expect(titles(form, '[role=combobox]')).toEqual([
      'Colours its row',
      'Sets how much room it takes',
    ]);
    form.unmount();
  });

  it('says what each number button adds or takes away, by the step of its type', async () => {
    const form = await mountForm({ stars: 3, price: 2 }, {});
    expect(titles(form, '[data-slot=increment] button')).toEqual([
      'Raises the number by 1',
      `Raises the number by ${DECIMAL_STEP}`,
      'Raises the number by 1',
    ]);
    expect(titles(form, '[data-slot=decrement] button')).toEqual([
      'Lowers the number by 1',
      `Lowers the number by ${DECIMAL_STEP}`,
      'Lowers the number by 1',
    ]);
    form.unmount();
  });

  it("says why a number button is disabled at the schema's maximum or minimum", async () => {
    const top = await mountForm({ stars: 5 }, {});
    const raise = top.find('[data-slot=increment] button');
    expect(raise.attributes('disabled')).toBeDefined();
    expect(raise.attributes('title')).toBe('5 is the highest number this field takes');
    expect(top.find('[data-slot=decrement] button').attributes('title')).toBe(
      'Lowers the number by 1',
    );
    top.unmount();
    const bottom = await mountForm({ stars: 0 }, {});
    const lower = bottom.find('[data-slot=decrement] button');
    expect(lower.attributes('disabled')).toBeDefined();
    expect(lower.attributes('title')).toBe('0 is the lowest number this field takes');
    bottom.unmount();
  });

  it('says why every control is disabled while the form is read-only', async () => {
    const form = await mountForm({ stars: 3, due: null }, { disabled: true });
    const controls = form.findAll(
      'input[inputmode], [data-slot=increment] button, [data-slot=decrement] button, [role=switch], [role=combobox]',
    );
    expect(controls).toHaveLength(13);
    for (const each of controls) {
      expect(each.attributes('disabled')).toBeDefined();
      expect(each.attributes('title')).toBe(LOCKED);
    }
    form.unmount();
  });

  it("says that None disables a nullable field's value, and not the form", async () => {
    const form = await mountForm({ due: null }, {});
    const due = form.findAll('input[inputmode]').at(-1);
    assert.isDefined(due);
    expect(due.attributes('disabled')).toBeDefined();
    expect(due.attributes('title')).toBe(NONE_ON);
    expect(titles(form, '[data-slot=increment] button').at(-1)).toBe(NONE_ON);
    expect(titles(form, '[data-slot=decrement] button').at(-1)).toBe(NONE_ON);
    form.unmount();
  });
});

describe("MagiciansJsonForms, the tooltips of the system's own controls", () => {
  it("says what each control does, in the field's own description", async () => {
    const form = await mountForm({ stars: 3, pinned: true }, { native: true });
    expect(titles(form, 'input[type=number]')).toEqual([
      'Rates it out of 5',
      'Sets what it costs',
      'Sets the days left',
    ]);
    expect(titles(form, 'input[type=checkbox]')).toEqual([
      'Keeps it at the top of the list',
      'Send no value: it clears the field',
    ]);
    expect(titles(form, 'select')).toEqual(['Colours its row', 'Sets how much room it takes']);
    form.unmount();
  });

  it('says why every control is disabled while the form is read-only, to the keyboard too', async () => {
    const form = await mountForm({ stars: 3, due: null }, { disabled: true, native: true });
    const controls = form.findAll('input, select');
    expect(controls).toHaveLength(7);
    for (const each of controls) {
      expect(each.attributes()).toMatchObject({
        'aria-disabled': 'true',
        'aria-description': LOCKED,
        title: LOCKED,
      });
      expect(each.attributes('disabled')).toBeUndefined();
    }
    form.unmount();
  });

  it("says that None disables a nullable field's value, and not the form", async () => {
    const form = await mountForm({ due: null }, { native: true });
    const due = form.findAll('input[type=number]').at(-1);
    assert.isDefined(due);
    expect(due.attributes()).toMatchObject({ 'aria-disabled': 'true', title: NONE_ON });
    form.unmount();
  });
});
