import type { JsonSchema, UISchemaElement } from '@jsonforms/core';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MagiciansFolderPicker from '../app/components/MagiciansFolderPicker.vue';
import MagiciansJsonForms from '../app/components/MagiciansJsonForms.vue';
import { nativeFolderDialog, slug } from '../app/jsonforms/folder-browser.ts';
import type { BrowseFolders } from '../app/types/folders.ts';

/** A shared folder `/s` with `projects/garden` (a PROJECT), `projects/full`, and `projects/new`. */
const tree: Record<string, { name: string; project?: boolean; empty?: boolean }[]> = {
  '/s': [{ name: 'projects' }],
  '/s/projects': [
    { name: 'garden', project: true },
    { name: 'full' },
    { name: 'new', empty: true },
  ],
  '/s/projects/garden': [],
  '/s/projects/full': [],
  '/s/projects/new': [],
};
const browse = vi.fn<BrowseFolders>(async (path = '/s') => {
  const entries = tree[path];
  if (!entries) {
    throw new Error(`${path} is not inside /s`);
  }
  return {
    root: '/s',
    path,
    ...(path !== '/s' && { parent: path.slice(0, path.lastIndexOf('/')) || '/s' }),
    folders: entries.map(({ name, project = false, empty = false }) => ({
      name,
      path: `${path}/${name}`,
      project,
      empty,
    })),
  };
});

/** Everything a test mounted, unmounted after it, so its buttons are gone. */
const mounted: { unmount: () => void }[] = [];
const mount: typeof mountSuspended = async (component, options) => {
  const wrapper = await mountSuspended(component, options);
  mounted.push(wrapper);
  return wrapper;
};
afterEach(() => {
  for (const wrapper of mounted.splice(0)) {
    wrapper.unmount();
  }
  browse.mockClear();
  vi.unstubAllGlobals();
  document.body.querySelectorAll('[role="dialog"]').forEach((dialog) => dialog.remove());
});

/** Lets what a press started finish: its promises, then the render they cause. */
async function settle() {
  await flushPromises();
  await nextTick();
  await flushPromises();
}
const buttons = () => [...document.body.querySelectorAll('button')];
async function click(label: string) {
  const button = buttons().find((candidate) => candidate.textContent?.trim() === label);
  if (!button) {
    throw new Error(
      `No ${label}: ${buttons()
        .map((b) => b.textContent?.trim() ?? '')
        .join(', ')}`,
    );
  }
  button.click();
  await settle();
}
/** The tooltip of the button labelled `label`. */
const titleOf = (label: string) =>
  buttons()
    .find((candidate) => candidate.textContent?.trim() === label)
    ?.getAttribute('title');
const lastValue = (picker: { emitted: (name: string) => unknown[][] | undefined }) =>
  picker.emitted('update:modelValue')?.at(-1)?.[0];

describe('MagiciansFolderPicker in a browser', () => {
  it('browses the shared folder and picks where a new folder goes, by its name', async () => {
    const picker = await mount(MagiciansFolderPicker, {
      props: { browse, pick: 'new', newName: 'home' },
      attachTo: document.body,
    });
    expect(picker.text()).toContain('No folder chosen yet');
    expect(titleOf('Choose where the new folder goes')).toBe(
      'Lists the folders The Trunk can reach, to choose from',
    );
    await click('Choose where the new folder goes');
    expect(document.body.textContent).toContain(
      "The Trunk shows only the folders inside /s: it can't reach any other.",
    );
    expect(titleOf('projects')).toBe('Shows the folders inside projects');
    expect(titleOf('Close')).toBe('Closes the list, and chooses no folder');
    await click('projects');
    expect(document.body.textContent).toContain('PROJECT');
    expect(titleOf('/s')).toBe('Goes back to /s');
    expect(titleOf('projects')).toBe('The folder shown now');
    const here = buttons().find(
      (candidate) => candidate.getAttribute('title') === 'The folder shown now',
    );
    expect(here?.getAttribute('aria-disabled')).toBe('true');
    const calls = browse.mock.calls.length;
    here?.click();
    await settle();
    expect(browse.mock.calls).toHaveLength(calls);
    expect(titleOf('Put it in this folder')).toBe('Makes the new folder inside the folder shown');
    await click('Put it in this folder');
    expect(picker.text()).toContain('It will make /s/projects/home');
    expect(lastValue(picker)).toBe('/s/projects/home');
    // A name already taken by a folder with things in it can't be used; an empty one can.
    await picker.setProps({ newName: 'full' });
    await settle();
    expect(picker.text()).toContain('/s/projects/full is already there');
    expect(lastValue(picker)).toBeUndefined();
    await picker.setProps({ newName: 'new' });
    await settle();
    expect(lastValue(picker)).toBe('/s/projects/new');
    await picker.setProps({ newName: '' });
    await settle();
    expect(picker.text()).toContain('Give it a short name above');
    // Choosing again starts where the last choice was; the breadcrumb leads back up.
    await click('Choose another folder');
    expect(browse).toHaveBeenLastCalledWith('/s/projects');
    await click('/s');
    expect(browse).toHaveBeenLastCalledWith('/s');
    await click('Close');
  });

  it('picks only a PROJECT folder for an existing PROJECT', async () => {
    const picker = await mount(MagiciansFolderPicker, {
      props: { browse, pick: 'project' },
      attachTo: document.body,
    });
    await click('Choose a PROJECT folder');
    await click('projects');
    expect(buttons().filter((button) => button.textContent?.trim() === 'Choose')).toHaveLength(1);
    expect(titleOf('Choose')).toBe('Takes garden as the PROJECT folder');
    expect(buttons().some((button) => button.textContent?.trim() === 'Use this folder')).toBe(
      false,
    );
    await click('Choose');
    expect(lastValue(picker)).toBe('/s/projects/garden');
    await click('Choose another folder');
    expect(browse).toHaveBeenLastCalledWith('/s/projects');
    await click('garden');
    expect(document.body.textContent).toContain('No folders in here.');
  });

  it('picks any folder, and says why a folder cannot be listed', async () => {
    const picker = await mount(MagiciansFolderPicker, {
      props: { browse },
      attachTo: document.body,
    });
    await click('Choose a folder');
    await click('Use this folder');
    expect(lastValue(picker)).toBe('/s');
    delete tree['/s'];
    await click('Choose another folder');
    expect(document.body.textContent).toContain('/s is not inside /s');
    tree['/s'] = [{ name: 'projects' }];
  });

  it('lists nothing while it is disabled, though the keyboard still reaches its button', async () => {
    await mount(MagiciansFolderPicker, {
      props: { browse, disabled: true },
      attachTo: document.body,
    });
    const button = buttons().find(
      (candidate) => candidate.textContent?.trim() === 'Choose a folder',
    );
    expect(button?.getAttribute('aria-disabled')).toBe('true');
    expect(button?.disabled).toBe(false);
    button?.click();
    await nextTick();
    expect(browse).not.toHaveBeenCalled();
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });

  it('starts at the shared folder when the last choice is gone', async () => {
    const picker = await mount(MagiciansFolderPicker, {
      props: { browse, pick: 'project' },
      attachTo: document.body,
    });
    await click('Choose a PROJECT folder');
    await click('projects');
    await click('Choose');
    const saved = tree['/s/projects'];
    delete tree['/s/projects'];
    await click('Choose another folder');
    expect(browse).toHaveBeenLastCalledWith(undefined);
    tree['/s/projects'] = saved ?? [];
    expect(lastValue(picker)).toBe('/s/projects/garden');
  });
});

describe('MagiciansFolderPicker in the desktop app', () => {
  it("checks the system dialog's folder, and says why one is refused", async () => {
    const pickFolder = vi.fn<() => Promise<string | undefined>>();
    const picker = await mount(MagiciansFolderPicker, {
      props: { browse, pick: 'project', native: { pickFolder } },
      attachTo: document.body,
    });
    pickFolder.mockResolvedValueOnce(undefined);
    await click('Choose a PROJECT folder');
    expect(picker.text()).toContain('No folder chosen yet');
    pickFolder.mockResolvedValueOnce('/s/projects/full');
    await click('Choose a PROJECT folder');
    expect(picker.text()).toContain('/s/projects/full is not a PROJECT folder');
    expect(lastValue(picker)).toBeUndefined();
    pickFolder.mockResolvedValueOnce('/s/projects/garden');
    await click('Choose another folder');
    expect(lastValue(picker)).toBe('/s/projects/garden');
    pickFolder.mockResolvedValueOnce('/elsewhere/x');
    await click('Choose another folder');
    expect(picker.text()).toContain('/elsewhere is not inside /s');
  });

  it('takes any folder the shared folder holds', async () => {
    const pickFolder = vi.fn<() => Promise<string | undefined>>(async () => '/s/projects');
    const picker = await mount(MagiciansFolderPicker, {
      props: { browse, pick: 'new', newName: 'home', native: { pickFolder } },
      attachTo: document.body,
    });
    await click('Choose where the new folder goes');
    expect(lastValue(picker)).toBe('/s/projects/home');
    pickFolder.mockResolvedValueOnce('/nope');
    await click('Choose another folder');
    expect(picker.text()).toContain('/nope is not inside /s');
  });
});

describe('MagiciansFolderPicker when a folder cannot be read', () => {
  it('says why it cannot list, and where it may look', async () => {
    const failing = vi.fn<BrowseFolders>().mockRejectedValue('offline');
    await mount(MagiciansFolderPicker, { props: { browse: failing }, attachTo: document.body });
    await click('Choose a folder');
    expect(document.body.textContent).toContain('offline');
    expect(document.body.textContent).toContain(
      'The Trunk shows only the folders inside the folder The Trunk shares',
    );
    document.body
      .querySelector<HTMLButtonElement>('[role="dialog"] button[aria-label="Close"]')
      ?.click();
    await settle();
    expect(document.body.textContent).not.toContain('The Trunk shows only the folders inside');
  });

  it("takes the dialog's folder, whether or not it can read it after", async () => {
    const failing = vi.fn<BrowseFolders>().mockRejectedValue(new Error('offline'));
    const pickFolder = vi.fn<() => Promise<string | undefined>>(async () => '/s/projects');
    const any = await mount(MagiciansFolderPicker, {
      props: { browse, native: { pickFolder } },
      attachTo: document.body,
    });
    await click('Choose a folder');
    expect(lastValue(any)).toBe('/s/projects');
    for (const wrapper of mounted.splice(0)) {
      wrapper.unmount();
    }
    await mount(MagiciansFolderPicker, {
      props: { browse: failing, pick: 'new', newName: 'home', native: { pickFolder } },
      attachTo: document.body,
    });
    await click('Choose where the new folder goes');
    expect(pickFolder).toHaveBeenCalledTimes(2);
    expect(failing).toHaveBeenCalledWith('/s/projects');
  });
});

describe('the folder browser helpers', () => {
  it('makes a short name', () => {
    expect(slug('  My Home!! 2 ')).toBe('my-home-2');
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
