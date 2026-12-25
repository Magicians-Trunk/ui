import type { JsonSchema, Layout } from '@jsonforms/core';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansJsonForms from './MagiciansJsonForms.vue';

const schema: JsonSchema = {
  type: 'object',
  properties: { title: { type: 'string' }, note: { type: 'string' } },
};

/** The classes of the box around the two fields, in a layout with these options. */
async function boxOf(options?: Layout['options']): Promise<string[]> {
  const uischema: Layout = {
    type: 'VerticalLayout',
    elements: [
      { type: 'Control', scope: '#/properties/title' },
      { type: 'Control', scope: '#/properties/note' },
    ],
    options,
  };
  const form = await mountSuspended(MagiciansJsonForms, { props: { schema, uischema, data: {} } });
  const inputs = form.findAll('input').map(({ element }) => element);
  expect(inputs).toHaveLength(2);
  let box = inputs[0]?.parentElement;
  while (box && !inputs.every((input) => box?.contains(input))) {
    box = box.parentElement;
  }
  return [...(box?.classList ?? [])];
}

describe('a layout of fields', () => {
  it('puts each field under the one before it', async () => {
    const box = await boxOf();
    expect(box).toContain('flex-col');
    expect(box).not.toContain('grid');
  });

  it('draws rows close together in one column', async () => {
    const box = await boxOf({ rows: 1 });
    expect(box).toContain('grid');
    expect(box).not.toContain('grid-cols-2');
  });

  it('draws rows in two columns', async () => {
    expect(await boxOf({ rows: 2 })).toContain('grid-cols-2');
  });
});
