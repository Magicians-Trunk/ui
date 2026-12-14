import type { JsonSchema, UISchemaElement } from '@jsonforms/core';
import { flushPromises } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansJsonForms from '../app/components/MagiciansJsonForms.vue';
import type { WizardQuery } from '../app/jsonforms/ask-when.ts';
import { askWhenOf } from '../app/jsonforms/ask-when-option.ts';

const schema: JsonSchema = {
  type: 'object',
  properties: { folder: { type: 'string' }, passphrase: { type: 'string' } },
};
const askWhen = {
  query: 'projects.addPassphrase',
  from: ['folder'],
  checking: 'Checking whether this folder needs a passphrase',
};
const fields = (option: unknown = askWhen): UISchemaElement[] => [
  { type: 'Control', scope: '#/properties/folder' },
  {
    type: 'Control',
    scope: '#/properties/passphrase',
    label: 'The passphrase',
    options: { format: 'password', askWhen: option },
  },
];
const form = (option?: unknown): UISchemaElement => ({
  type: 'VerticalLayout',
  elements: fields(option),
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

async function mountAsking(
  data: Record<string, unknown>,
  askQuery?: WizardQuery,
  option?: unknown,
) {
  const mounted = await mountSuspended(MagiciansJsonForms, {
    props: { schema, uischema: form(option), data, askQuery },
  });
  const passphrase = () => mounted.find('input[type="password"]');
  const lastData = () => mounted.emitted<[Record<string, unknown>]>('update:data')?.at(-1)?.[0];
  const checking = () => mounted.emitted<[string | undefined]>('update:checking')?.at(-1)?.[0];
  return { mounted, passphrase, lastData, checking };
}

describe('a field asked when its query says so', () => {
  it('is not asked, and sends no value, before the field it reads has one', async () => {
    const { query, asked } = deferredQuery();
    const { mounted, passphrase, lastData } = await mountAsking({ passphrase: 'left' }, query);
    await flushPromises();
    expect(passphrase().exists()).toBe(false);
    expect(mounted.findComponent({ name: 'USkeleton' }).exists()).toBe(false);
    expect(asked).toEqual([]);
    expect(lastData()).toEqual({});
  });

  it('shows a skeleton while it asks, then the field with the reason when it is needed', async () => {
    const { query, asked, pending } = deferredQuery();
    const { mounted, passphrase, checking } = await mountAsking({ folder: '/s/garden' }, query);
    expect(asked).toEqual([
      { operation: 'projects.addPassphrase', input: { folder: '/s/garden' } },
    ]);
    expect(mounted.findComponent({ name: 'USkeleton' }).attributes('aria-label')).toBe(
      askWhen.checking,
    );
    expect(passphrase().exists()).toBe(false);
    expect(checking()).toBe(askWhen.checking);
    pending[0]?.resolve({ needed: true, reason: 'It comes from another install.' });
    await flushPromises();
    expect(mounted.findComponent({ name: 'USkeleton' }).exists()).toBe(false);
    expect(passphrase().exists()).toBe(true);
    expect(mounted.text()).toContain('The passphrase');
    expect(mounted.text()).toContain('It comes from another install.');
    expect(checking()).toBeUndefined();
  });

  it('is not asked, and drops what was typed, when the query says it is not needed', async () => {
    const { query, pending } = deferredQuery();
    const { passphrase, lastData } = await mountAsking(
      { folder: '/s/garden', passphrase: 'typed' },
      query,
    );
    pending[0]?.resolve({ needed: false });
    await flushPromises();
    expect(passphrase().exists()).toBe(false);
    expect(lastData()).toEqual({ folder: '/s/garden' });
  });

  it("is asked, saying why, when the query fails or answers what it can't read", async () => {
    const { query, pending } = deferredQuery();
    const failed = await mountAsking({ folder: '/s/garden' }, query);
    pending[0]?.reject(new Error('The Secrets Service is not answering'));
    await flushPromises();
    expect(failed.passphrase().exists()).toBe(true);
    expect(failed.mounted.text()).toContain('The Secrets Service is not answering');

    const odd = await mountAsking({ folder: '/s/garden' }, query);
    pending[1]?.resolve({ needed: 'maybe' });
    await flushPromises();
    expect(odd.mounted.text()).toContain(
      'The Trunk asks for this, because it could not tell whether it is needed.',
    );
    const empty = await mountAsking({ folder: '/s/garden' }, query);
    pending[2]?.resolve(null);
    await flushPromises();
    expect(empty.mounted.text()).toContain(
      'The Trunk asks for this, because it could not tell whether it is needed.',
    );

    const thrown = await mountAsking({ folder: '/s/garden' }, query);
    pending[3]?.reject('refused');
    await flushPromises();
    expect(thrown.mounted.text()).toContain('refused');

    const none = await mountAsking({ folder: '/s/garden' });
    await flushPromises();
    expect(none.mounted.text()).toContain('This page cannot ask whether this field is needed');
  });

  it('drops an answer for a folder that is no longer picked', async () => {
    const { query, asked, pending } = deferredQuery();
    const { mounted, passphrase } = await mountAsking({ folder: '/s/garden' }, query);
    await mounted.setProps({ data: { folder: '/s/notes' } });
    await flushPromises();
    expect(asked.map(({ input }) => input.folder)).toEqual(['/s/garden', '/s/notes']);
    pending[1]?.resolve({ needed: false });
    pending[0]?.resolve({ needed: true, reason: 'It comes from another install.' });
    await flushPromises();
    expect(passphrase().exists()).toBe(false);
  });

  it('stops the wizard waiting when its step is left while it asks', async () => {
    const { query } = deferredQuery();
    const mounted = await mountSuspended(MagiciansJsonForms, {
      props: {
        schema,
        data: { folder: '/s/garden' },
        askQuery: query,
        uischema: {
          type: 'Categorization',
          elements: [
            { type: 'Category', label: 'Folder', elements: fields() },
            { type: 'Category', label: 'Done', elements: [] },
          ],
        },
      },
    });
    const checking = () => mounted.emitted<[string | undefined]>('update:checking')?.at(-1)?.[0];
    expect(checking()).toBe(askWhen.checking);
    await mounted
      .findAll('button')
      .find((button) => button.text() === 'Next')
      ?.trigger('click');
    await flushPromises();
    expect(checking()).toBeUndefined();
  });

  it('is asked, saying so, when its option names no query', async () => {
    const { passphrase, mounted } = await mountAsking({}, undefined, { from: ['folder'] });
    expect(passphrase().exists()).toBe(true);
    expect(mounted.text()).toContain(
      'The Trunk asks for this, because it could not tell whether it is needed.',
    );
  });
});

describe('askWhenOf()', () => {
  it('reads a query, the fields it reads and its checking words, and nothing less', () => {
    expect(askWhenOf(askWhen)).toEqual(askWhen);
    for (const option of [
      'projects.addPassphrase',
      null,
      { ...askWhen, query: '' },
      { ...askWhen, checking: undefined },
      { ...askWhen, from: 'folder' },
      { ...askWhen, from: [] },
      { ...askWhen, from: ['folder', 2] },
    ]) {
      expect(askWhenOf(option)).toBeUndefined();
    }
  });
});
