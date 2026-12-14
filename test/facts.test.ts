import type { ControlElement, JsonSchema } from '@jsonforms/core';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansJsonForms from '../app/components/MagiciansJsonForms.vue';
import { MASK } from '../app/jsonforms/read-only.ts';

const schema: JsonSchema = {
  type: 'object',
  properties: {
    secret: { type: 'string' },
    stars: { type: 'integer' },
    pinned: { type: 'boolean' },
    folder: { type: 'string' },
    values: { type: 'object', additionalProperties: { type: 'string' } },
    color: { type: 'string', enum: ['red', 'blue'] },
    size: {
      oneOf: [
        { const: 's', title: 'Small' },
        { const: 'l', title: 'Large' },
      ],
    },
    locked: { type: 'boolean', readOnly: true },
    count: { type: 'integer', readOnly: true },
    labels: { type: 'object', additionalProperties: { type: 'string' }, readOnly: true },
  },
};

const fixed = (name: string, options: Record<string, unknown> = {}): ControlElement => ({
  type: 'Control',
  scope: `#/properties/${name}`,
  options: { fixedWhenGiven: true, ...options },
});

const plain = (name: string): ControlElement => ({
  type: 'Control',
  scope: `#/properties/${name}`,
});

async function fact(uischema: ControlElement, data: Record<string, unknown>) {
  const form = await mountSuspended(MagiciansJsonForms, { props: { schema, uischema, data } });
  // A fact's line is the one paragraph with the control's id.
  return { form, line: form.find('p[id]') };
}

describe('a fact of a wizard', () => {
  it('shows each kind of field it was given as one labelled line, with no control', async () => {
    const cases: [ControlElement, Record<string, unknown>, string][] = [
      [fixed('stars'), { stars: 3 }, 'Stars: 3'],
      [fixed('pinned'), { pinned: true }, 'Pinned: Yes'],
      [fixed('pinned'), { pinned: false }, 'Pinned: No'],
      [
        fixed('folder', { format: 'folder' }),
        { folder: '/projects/notes' },
        'Folder: /projects/notes',
      ],
      [fixed('values'), { values: { region: 'eu', zone: 'b' } }, 'Values: region = eu, zone = b'],
      [fixed('color'), { color: 'blue' }, 'Color: blue'],
      [fixed('size'), { size: 'l' }, 'Size: Large'],
    ];
    for (const [uischema, data, text] of cases) {
      const { form, line } = await fact(uischema, data);
      expect(line.text()).toBe(text);
      expect(form.find('input').exists()).toBe(false);
      expect(form.find('[role="switch"]').exists()).toBe(false);
      expect(form.findComponent({ name: 'USelect' }).exists()).toBe(false);
    }
  });

  it('masks a secret fact, and says only that it is set', async () => {
    const text = await fact(fixed('secret', { format: 'password' }), { secret: 'hunter2' });
    expect(text.line.text()).toBe(`Secret: ${MASK}`);
    const pairs = await fact(fixed('values', { secret: true }), { values: { token: 'abc' } });
    expect(pairs.line.text()).toBe(`Values: token = ${MASK}`);
  });

  it('shows a field whose schema says readOnly as a fact, given or not', async () => {
    expect((await fact(plain('locked'), { locked: true })).line.text()).toBe('Locked: Yes');
    expect((await fact(plain('count'), {})).line.text()).toBe('Count: Not set');
    expect((await fact(plain('labels'), {})).line.text()).toBe('Labels: Not set');
  });

  it('keeps a field fixed when given a control while it opens empty', async () => {
    const number = await fact(fixed('stars'), {});
    expect(number.form.find('input').exists()).toBe(true);
    const toggle = await fact(fixed('pinned'), {});
    expect(toggle.form.find('[role="switch"]').exists()).toBe(true);
    const select = await fact(fixed('color'), {});
    expect(select.form.findComponent({ name: 'USelect' }).exists()).toBe(true);
    const pairs = await fact(fixed('values'), {});
    expect(pairs.form.findAll('input')).toHaveLength(2);
  });
});
