import type { JsonSchema, UISchemaElement } from '@jsonforms/core';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { DOMWrapper } from '@vue/test-utils';
import { assert, describe, expect, it } from 'vitest';
import MagiciansJsonForms from '../app/components/MagiciansJsonForms.vue';

const schema: JsonSchema = {
  type: 'object',
  properties: {
    stars: { type: 'integer', minimum: 0, maximum: 5, description: 'How good it is' },
    price: { type: 'number' },
    pinned: { type: 'boolean' },
    color: { type: 'string', enum: ['red', 'blue'] },
    size: {
      oneOf: [
        { const: 1, title: 'Small' },
        { const: 2, title: 'Large' },
      ],
    },
    note: { type: ['string', 'null'] },
  },
  required: ['stars'],
};

const uischema: UISchemaElement = {
  type: 'VerticalLayout',
  elements: ['stars', 'price', 'pinned', 'color', 'size', 'note'].map((name) => ({
    type: 'Control',
    scope: `#/properties/${name}`,
  })),
};

const mountNative = (data: Record<string, unknown> = {}, disabled = false) =>
  mountSuspended(MagiciansJsonForms, { props: { schema, uischema, data, native: true, disabled } });

/** The words of the field's label that names a control, by the control's id. */
const labelOf = (form: Awaited<ReturnType<typeof mountNative>>, id: string | undefined) =>
  form.find(`label[for="${id}"]`).text();

/** The text of each option that a select shows as chosen. */
const selectedText = (select: DOMWrapper<HTMLSelectElement>) =>
  Array.from(select.element.selectedOptions, (option) => option.text);

/** The last value the form reported through `v-model:data`. */
const lastData = (form: Awaited<ReturnType<typeof mountNative>>) =>
  form.emitted<[Record<string, unknown>]>('update:data')?.at(-1)?.[0];

describe("MagiciansJsonForms, drawing the system's own controls", () => {
  it('draws a native number field, tick box read out as a switch, and selects, each labelled', async () => {
    const form = await mountNative({ stars: 3, pinned: true, color: 'blue', size: 2 });
    for (const name of ['USelect', 'USwitch', 'UInputNumber', 'UFormField']) {
      expect(form.findComponent({ name }).exists()).toBe(false);
    }
    const stars = form.find<HTMLInputElement>('input[type=number]');
    expect(stars.element.value).toBe('3');
    expect(stars.attributes()).toMatchObject({ min: '0', max: '5', step: '1' });
    expect(stars.attributes('aria-required')).toBe('true');
    expect(labelOf(form, stars.attributes('id'))).toContain('Stars');
    const described = stars
      .attributes('aria-describedby')!
      .split(' ')
      .map((id) => form.find(`[id="${id}"]`))
      .filter((found) => found.exists())
      .map((found) => found.text());
    expect(described).toEqual(['How good it is']);
    const pinned = form.find<HTMLInputElement>('input[type=checkbox][role=switch]');
    expect(pinned.element.checked).toBe(true);
    expect(labelOf(form, pinned.attributes('id'))).toContain('Pinned');
    const [color, size] = form.findAll<HTMLSelectElement>('select');
    assert.isDefined(color);
    assert.isDefined(size);
    expect(color.findAll('option').map((option) => option.text())).toEqual(['red', 'blue']);
    expect(selectedText(color)).toEqual(['blue']);
    expect(selectedText(size)).toEqual(['Large']);
    form.unmount();
  });

  it('reports a number, a tick and each choice in its own type', async () => {
    const form = await mountNative({ stars: 3 });
    await form.find('input[type=number]').setValue('4');
    expect(lastData(form)).toMatchObject({ stars: 4 });
    await form.find('input[type=checkbox][role=switch]').setValue(true);
    expect(lastData(form)).toMatchObject({ pinned: true });
    const [color, size] = form.findAll<HTMLSelectElement>('select');
    assert.isDefined(color);
    assert.isDefined(size);
    await color.setValue('0');
    expect(lastData(form)).toMatchObject({ color: 'red' });
    await size.setValue('1');
    expect(lastData(form)).toMatchObject({ size: 2 });
    form.unmount();
  });

  it('shows a value it opens with that is no choice by its label and why, and sends nothing for it until a choice', async () => {
    const phase: JsonSchema = {
      type: 'object',
      properties: {
        phase: {
          type: 'string',
          enum: ['a', 'b'],
          oneOf: [
            { const: 'a', title: 'Alpha' },
            { const: 'c', title: 'Claimed', readOnly: true, description: 'Only a claim sets it.' },
            { const: 'b', title: 'Beta' },
          ],
        },
      },
    };
    const form = await mountSuspended(MagiciansJsonForms, {
      props: {
        schema: phase,
        uischema: { type: 'Control', scope: '#/properties/phase' },
        data: { phase: 'c' },
        native: true,
      },
    });
    expect(lastData(form)).toEqual({});
    const select = form.find<HTMLSelectElement>('select');
    expect(selectedText(select)).toEqual(['Claimed']);
    expect(select.attributes('title')).toBe('Only a claim sets it.');
    expect(select.findAll('option:not([disabled])').map((option) => option.text())).toEqual([
      'Alpha',
      'Beta',
    ]);
    await select.setValue('1');
    expect(lastData(form)).toEqual({ phase: 'b' });
    expect(selectedText(select)).toEqual(['Beta']);
    expect(select.attributes('title')).toBeUndefined();
    form.unmount();
  });

  it('unsets an optional number once emptied, and keeps a required one', async () => {
    const form = await mountNative({ stars: 3, price: 2 });
    const [stars, price] = form.findAll('input[type=number]');
    assert.isDefined(stars);
    assert.isDefined(price);
    await price.setValue('');
    expect(lastData(form)).not.toHaveProperty('price');
    const before = form.emitted('update:data')?.length;
    await stars.setValue('');
    expect(form.emitted('update:data')?.length).toBe(before);
    form.unmount();
  });

  it('clears a field to null with its None tick box, and unsets it again', async () => {
    const form = await mountNative({ stars: 3, note: 'hi' });
    const none = form
      .findAll('label')
      .find((label) => label.text() === 'None')!
      .find<HTMLInputElement>('input');
    expect(none.attributes('role')).toBe('switch');
    expect(none.attributes('title')).toBe('Send no value: it clears the field');
    await none.setValue(true);
    expect(lastData(form)).toMatchObject({ note: null });
    await form.setProps({ data: lastData(form) });
    expect(none.attributes('title')).toBe('Give it a value instead');
    await none.setValue(false);
    expect(lastData(form)).not.toHaveProperty('note');
    form.unmount();
  });

  it('turns every control off while the form is being sent', async () => {
    const form = await mountNative({ stars: 3 }, true);
    const controls = form.findAll('input, select');
    expect(controls.length).toBeGreaterThan(0);
    // The system's own controls are aria-disabled, so the keyboard still reaches their reason.
    // The text field is Nuxt UI's, and disabled.
    const off = (each: (typeof controls)[number]) =>
      each.attributes('aria-disabled') === 'true' || each.attributes('disabled') !== undefined;
    expect(controls.every(off)).toBe(true);
    form.unmount();
  });

  it("says a field's error under it, by the id it is described by", async () => {
    const form = await mountNative({ stars: 3 });
    await form.find('input[type=number]').setValue('');
    await form.setProps({ data: {} });
    const stars = form.find('input[type=number]');
    expect(form.find(`[id="${stars.attributes('id')}-error"]`).text()).toContain('required');
    form.unmount();
  });
});
