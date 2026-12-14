import type { JsonSchema, UISchemaElement } from '@jsonforms/core';
import { flushPromises } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansJsonForms from '../app/components/MagiciansJsonForms.vue';
import type { WizardQuery } from '../app/jsonforms/ask-when.ts';
import { labelFromOf } from '../app/jsonforms/label-from.ts';

const plum = '00000000-0000-4000-8000-000000000001';
const fig = '00000000-0000-4000-8000-000000000002';
const schema: JsonSchema = { type: 'object', properties: { node: { type: 'string' } } };
const labelFrom = { query: 'node.get', input: 'id', label: 'label' };
const form = (option: unknown = labelFrom): UISchemaElement => ({
  type: 'VerticalLayout',
  elements: [
    {
      type: 'Control',
      scope: '#/properties/node',
      label: 'Node',
      options: { readonly: true, labelFrom: option },
    },
  ],
});

/** A query whose answers the test gives, in any order. It records what the caller asked. */
function deferredQuery() {
  const asked: { operation: string; input: Record<string, unknown> }[] = [];
  const pending: { resolve: (body: unknown) => void; reject: (error: unknown) => void }[] = [];
  const query: WizardQuery = (operation, input) => {
    asked.push({ operation, input });
    return new Promise((resolve, reject) => pending.push({ resolve, reject }));
  };
  return { query, asked, pending };
}

async function mountReference(data: Record<string, unknown>, askQuery?: WizardQuery) {
  const mounted = await mountSuspended(MagiciansJsonForms, {
    props: { schema, uischema: form(), data, askQuery },
  });
  const shown = () => mounted.find('p[title]');
  return { mounted, shown };
}

describe('a field that refers to something by its id', () => {
  it('shows a skeleton while it asks, then the name, with the id as its title', async () => {
    const { query, asked, pending } = deferredQuery();
    const { mounted, shown } = await mountReference({ node: plum }, query);
    expect(asked).toEqual([{ operation: 'node.get', input: { id: plum } }]);
    expect(mounted.findComponent({ name: 'USkeleton' }).attributes('aria-label')).toBe(
      `Finding the name of ${plum}`,
    );
    pending[0]?.resolve({ id: plum, label: 'Plant the plums' });
    await flushPromises();
    expect(mounted.text()).toContain('Node');
    expect(shown().text()).toBe('Plant the plums');
    expect(shown().attributes('title')).toBe(plum);
    expect(mounted.find('input').exists()).toBe(false);
  });

  it('shows the id, and says why in its title, when the query fails or names nothing', async () => {
    const { query, pending } = deferredQuery();
    const failed = await mountReference({ node: plum }, query);
    pending[0]?.reject(new Error('No node has this id'));
    await flushPromises();
    expect(failed.shown().text()).toBe(plum);
    expect(failed.shown().attributes('title')).toBe(`${plum}: No node has this id`);

    const thrown = await mountReference({ node: plum }, query);
    pending[1]?.reject('refused');
    await flushPromises();
    expect(thrown.shown().attributes('title')).toBe(`${plum}: refused`);

    const unnamed = await mountReference({ node: plum }, query);
    pending[2]?.resolve({ id: plum });
    await flushPromises();
    expect(unnamed.shown().attributes('title')).toBe(`${plum}: The SERVICE did not name it`);

    const empty = await mountReference({ node: plum }, query);
    pending[3]?.resolve(null);
    await flushPromises();
    expect(empty.shown().text()).toBe(plum);
  });

  it('drops the answer for an id the field no longer holds', async () => {
    const { query, asked, pending } = deferredQuery();
    const { mounted, shown } = await mountReference({ node: plum }, query);
    await mounted.setProps({ data: { node: fig } });
    await flushPromises();
    expect(asked.map(({ input }) => input.id)).toEqual([plum, fig]);
    pending[1]?.resolve({ label: 'Pick the figs' });
    pending[0]?.resolve({ label: 'Plant the plums' });
    await flushPromises();
    expect(shown().text()).toBe('Pick the figs');
  });

  it("is the field's own control, and asks nothing, while it has no value", async () => {
    const { query, asked } = deferredQuery();
    const { mounted } = await mountReference({}, query);
    await flushPromises();
    expect(asked).toEqual([]);
    expect(mounted.find('input').exists()).toBe(true);
    expect(mounted.findComponent({ name: 'USkeleton' }).exists()).toBe(false);
  });
});

describe('labelFromOf()', () => {
  it('reads an option with every part, and nothing else', () => {
    expect(labelFromOf(labelFrom)).toEqual(labelFrom);
    for (const option of [
      undefined,
      'node.get',
      { ...labelFrom, query: '' },
      { ...labelFrom, input: 2 },
      { ...labelFrom, label: undefined },
    ]) {
      expect(labelFromOf(option)).toBeUndefined();
    }
  });
});
