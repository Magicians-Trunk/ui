import type { JsonSchema, UISchemaElement } from '@jsonforms/core';
import { flushPromises } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansJsonForms from '../app/components/MagiciansJsonForms.vue';
import type { WizardQuery } from '../app/jsonforms/ask-when.ts';
import {
  choicesFromOf,
  choicesOf,
  factFromOf,
  factOf,
  FILL_IN_FIRST,
  noChoices,
} from '../app/jsonforms/from-query.ts';

const schema: JsonSchema = {
  type: 'object',
  properties: { project: { type: 'string' }, service: { type: 'string' } },
};
const choicesFrom = { query: 'services.list', from: ['project'], value: 'service' };
const factFrom = {
  query: 'secret.get',
  from: ['project', 'service'],
  fact: 'version',
  checking: 'Reading the current version...',
};
const serviceField = (options: Record<string, unknown> = {}): UISchemaElement => ({
  type: 'Control',
  scope: '#/properties/service',
  label: 'SERVICE',
  options: { choicesFrom, ...options },
});
const versionFact: UISchemaElement = {
  type: 'Label',
  text: 'Current version',
  options: { factFrom },
};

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

async function mountForm(
  uischema: UISchemaElement,
  data: Record<string, unknown>,
  askQuery?: WizardQuery,
) {
  return mountSuspended(MagiciansJsonForms, {
    props: { schema, uischema: { type: 'VerticalLayout', elements: [uischema] }, data, askQuery },
  });
}

describe('a field whose choices come from a query', () => {
  it('shows a skeleton while it asks, then a select of what the query lists', async () => {
    const { query, asked, pending } = deferredQuery();
    const form = await mountForm(serviceField(), { project: 'home' }, query);
    expect(asked).toEqual([{ operation: 'services.list', input: { project: 'home' } }]);
    expect(form.findComponent({ name: 'USkeleton' }).attributes('aria-label')).toBe(
      'Finding the choices for SERVICE',
    );
    pending[0]?.resolve([{ service: 'notes' }, { service: 'wiki' }, { other: 'x' }]);
    await flushPromises();
    const select = form.findComponent({ name: 'USelect' });
    expect(select.props('items')).toEqual([
      { value: 'notes', label: 'notes' },
      { value: 'wiki', label: 'wiki' },
    ]);
    select.vm.$emit('update:modelValue', 'wiki');
    await flushPromises();
    expect(form.emitted<[Record<string, unknown>]>('update:data')?.at(-1)?.[0]).toEqual({
      project: 'home',
      service: 'wiki',
    });
  });

  it('lets the person type the value, and says why, when the query fails or lists nothing', async () => {
    const { query, pending } = deferredQuery();
    const failed = await mountForm(serviceField(), { project: 'home' }, query);
    pending[0]?.reject(new Error('You cannot see this PROJECT'));
    await flushPromises();
    expect(failed.find('input').exists()).toBe(true);
    expect(failed.text()).toContain('You cannot see this PROJECT');

    const thrown = await mountForm(serviceField(), { project: 'home' }, query);
    pending[1]?.reject('refused');
    await flushPromises();
    expect(thrown.text()).toContain('refused');

    const none = await mountForm(serviceField(), { project: 'home' }, query);
    pending[2]?.resolve([]);
    await flushPromises();
    expect(none.find('input').exists()).toBe(true);
    expect(none.text()).toContain(noChoices('SERVICE'));
  });

  it('asks nothing until the fields it reads have values, and drops a stale answer', async () => {
    const { query, asked, pending } = deferredQuery();
    const form = await mountForm(serviceField(), {}, query);
    expect(asked).toEqual([]);
    expect(form.find('input').exists()).toBe(true);
    await form.setProps({ data: { project: 'home' } });
    await form.setProps({ data: { project: 'work' } });
    pending[1]?.resolve([{ service: 'ledger' }]);
    pending[0]?.resolve([{ service: 'notes' }]);
    await flushPromises();
    expect(form.findComponent({ name: 'USelect' }).props('items')).toEqual([
      { value: 'ledger', label: 'ledger' },
    ]);
    await form.setProps({ data: {} });
    await flushPromises();
    expect(form.find('input').exists()).toBe(true);
  });

  it('stays a fact, and asks nothing, when a link gave its value', async () => {
    const { query, asked } = deferredQuery();
    const form = await mountForm(
      serviceField({ fixedWhenGiven: true }),
      { project: 'home', service: 'notes' },
      query,
    );
    expect(asked).toEqual([]);
    expect(form.find('p[id]').text()).toBe('SERVICE: notes');
  });
});

describe('a fact that comes from a query', () => {
  it('shows a skeleton and holds the form while it asks, then the fact', async () => {
    const { query, asked, pending } = deferredQuery();
    const form = await mountForm(versionFact, { project: 'home', service: 'notes' }, query);
    expect(asked).toEqual([
      { operation: 'secret.get', input: { project: 'home', service: 'notes' } },
    ]);
    expect(form.findComponent({ name: 'USkeleton' }).attributes('aria-label')).toBe(
      factFrom.checking,
    );
    expect(form.emitted<[string | undefined]>('update:checking')?.at(-1)?.[0]).toBe(
      factFrom.checking,
    );
    pending[0]?.resolve({ version: 3 });
    await flushPromises();
    expect(form.text()).toBe('Current version: 3');
    expect(form.emitted<[string | undefined]>('update:checking')?.at(-1)?.[0]).toBeUndefined();
  });

  it('says why there is no fact when the query fails or does not say', async () => {
    const { query, pending } = deferredQuery();
    const data = { project: 'home', service: 'notes' };
    const failed = await mountForm(versionFact, data, query);
    pending[0]?.reject(new Error('No secret has this name'));
    await flushPromises();
    expect(failed.text()).toBe('Current version: No secret has this name');
    const thrown = await mountForm(versionFact, data, query);
    pending[1]?.reject('refused');
    await flushPromises();
    expect(thrown.text()).toBe('Current version: refused');
    const silent = await mountForm(versionFact, data, query);
    pending[2]?.resolve({});
    await flushPromises();
    expect(silent.text()).toBe('Current version: The SERVICE did not say');
  });

  it('waits for the fields it reads, and drops a stale answer', async () => {
    const { query, asked, pending } = deferredQuery();
    const form = await mountForm(versionFact, { project: 'home' }, query);
    expect(asked).toEqual([]);
    expect(form.text()).toBe(`Current version: ${FILL_IN_FIRST}`);
    await form.setProps({ data: { project: 'home', service: 'notes' } });
    await form.setProps({ data: { project: 'home', service: 'wiki' } });
    pending[1]?.resolve({ version: 7 });
    pending[0]?.resolve({ version: 2 });
    await flushPromises();
    expect(form.text()).toBe('Current version: 7');
    await form.setProps({ data: { project: 'home' } });
    await flushPromises();
    expect(form.text()).toBe(`Current version: ${FILL_IN_FIRST}`);
    form.unmount();
  });
});

describe('the options as written', () => {
  it('takes a choicesFrom or factFrom only when it has every part', () => {
    expect(choicesFromOf(choicesFrom)).toEqual(choicesFrom);
    expect(choicesFromOf({ ...choicesFrom, label: 'title' })).toEqual({
      ...choicesFrom,
      label: 'title',
    });
    expect(choicesFromOf({ ...choicesFrom, from: [] })).toBeUndefined();
    expect(choicesFromOf({ ...choicesFrom, from: ['project', 3] })).toBeUndefined();
    expect(choicesFromOf({ ...choicesFrom, from: 'project' })).toBeUndefined();
    expect(choicesFromOf({ query: 'services.list', from: ['project'] })).toBeUndefined();
    expect(choicesFromOf(null)).toBeUndefined();
    expect(factFromOf(factFrom)).toEqual(factFrom);
    expect(factFromOf({ ...factFrom, checking: '' })).toBeUndefined();
    expect(factFromOf('secret.get')).toBeUndefined();
  });

  it('reads the choices and the fact from an answer', () => {
    const titled = { ...choicesFrom, label: 'title' };
    expect(choicesOf([{ service: 'notes', title: 'Notes' }, { service: 'wiki' }], titled)).toEqual([
      { value: 'notes', label: 'Notes' },
      { value: 'wiki', label: 'wiki' },
    ]);
    expect(choicesOf([null, 'notes', { service: 3 }], choicesFrom)).toEqual([]);
    expect(choicesOf({ service: 'notes' }, choicesFrom)).toEqual([]);
    expect(factOf({ version: 'v2' }, factFrom)).toBe('v2');
    expect(factOf({ version: true }, factFrom)).toBeUndefined();
    expect(factOf(null, factFrom)).toBeUndefined();
  });
});
