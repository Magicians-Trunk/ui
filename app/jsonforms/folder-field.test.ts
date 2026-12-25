import type { JsonSchema, UISchemaElement } from '@jsonforms/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BrowseFolders } from '../folder-picker/folders.ts';
import { browse, buttons, cleanUp, click, mount, mounted, settle } from '../../test/folders.ts';
import { LONGEST_SHORT_NAME, nativeFolderDialog, slug } from './folder-browser.ts';
import MagiciansJsonForms from './MagiciansJsonForms.vue';

afterEach(cleanUp);

describe('the folder browser helpers', () => {
  it('makes a short name', () => {
    expect(slug('  My Home!! 2 ')).toBe('my-home-2');
  });

  it('cuts a long name to the longest length, and leaves no dash at the cut', () => {
    expect(slug('a'.repeat(LONGEST_SHORT_NAME + 1))).toBe('a'.repeat(LONGEST_SHORT_NAME));
    const upToTheDash = 'a'.repeat(LONGEST_SHORT_NAME - 1);
    expect(slug(`${upToTheDash} b`)).toBe(upToTheDash);
  });

  it("finds the desktop app's dialog only when the page is in the app", async () => {
    expect(nativeFolderDialog()).toBeUndefined();
    vi.stubGlobal('trunk', { quit: () => {} });
    expect(nativeFolderDialog()).toBeUndefined();
    vi.stubGlobal('trunk', { pickFolder: 'not a function' });
    expect(nativeFolderDialog()).toBeUndefined();
    vi.stubGlobal('trunk', { pickFolder: async () => '/s/x' });
    expect(await nativeFolderDialog()?.pickFolder()).toBe('/s/x');
    vi.stubGlobal('trunk', { pickFolder: async () => null });
    expect(await nativeFolderDialog()?.pickFolder()).toBeUndefined();
  });
});

const schema: JsonSchema = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    name: { type: 'string' },
    folder: { type: 'string' },
  },
  required: ['folder'],
};
const uischema = (options: Record<string, unknown>): UISchemaElement => ({
  type: 'VerticalLayout',
  elements: [
    { type: 'Control', scope: '#/properties/title', options: { placeholder: 'My Home' } },
    { type: 'Control', scope: '#/properties/name', options: { slugFrom: 'title' } },
    {
      type: 'Control',
      scope: '#/properties/folder',
      options: { format: 'folder', browse: 'folders.list', ...options },
    },
  ],
});
/** Lists folders for a wizard, whatever query it names. */
const browseFolders = (_operation: string, path?: string) => browse(path);

describe('a folder field in a wizard', () => {
  it('follows the title as a short name, and picks the new folder with it', async () => {
    const asked =
      vi.fn<(operation: string, path?: string) => ReturnType<BrowseFolders>>(browseFolders);
    const form = await mount(MagiciansJsonForms, {
      props: {
        schema,
        uischema: uischema({ pick: 'new', nameFrom: 'name' }),
        browseFolders: asked,
      },
      attachTo: document.body,
    });
    expect(form.find('input[placeholder="My Home"]').exists()).toBe(true);
    await form.find('input[id*="/title"]').setValue('My Home');
    await settle();
    expect(form.find<HTMLInputElement>('input[id*="/name"]').element.value).toBe('my-home');
    await click('Choose where the new folder goes');
    expect(asked).toHaveBeenCalledWith('folders.list', undefined);
    await click('Put it in this folder');
    const data = form.emitted<[Record<string, unknown>]>('update:data')?.at(-1)?.[0];
    expect(data).toMatchObject({ name: 'my-home', folder: '/s/my-home' });
    // Typing in the short name stops it following the title.
    await form.find('input[id*="/name"]').setValue('home');
    await form.find('input[id*="/title"]').setValue('Something else');
    await settle();
    expect(form.find<HTMLInputElement>('input[id*="/name"]').element.value).toBe('home');
  });

  it('says so when the page cannot list folders', async () => {
    await mount(MagiciansJsonForms, {
      props: { schema, uischema: uischema({ pick: 'any' }) },
      attachTo: document.body,
    });
    await click('Choose a folder');
    expect(document.body.textContent).toContain('This page cannot list folders');
    await click('Close');
  });

  it('picks a PROJECT folder in a wizard, and an unknown pick is any folder', async () => {
    await mount(MagiciansJsonForms, {
      props: { schema, uischema: uischema({ pick: 'project' }), browseFolders },
      attachTo: document.body,
    });
    expect(buttons().some((b) => b.textContent?.trim() === 'Choose a PROJECT folder')).toBe(true);
    for (const wrapper of mounted.splice(0)) {
      wrapper.unmount();
    }
    await mount(MagiciansJsonForms, {
      props: { schema, uischema: uischema({ pick: 'other' }), browseFolders },
      attachTo: document.body,
    });
    expect(buttons().some((b) => b.textContent?.trim() === 'Choose a folder')).toBe(true);
  });
});
