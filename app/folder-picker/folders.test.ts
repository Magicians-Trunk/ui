import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import {
  browse,
  buttons,
  cleanUp,
  click,
  mount,
  mounted,
  settle,
  tree,
} from '../../test/folders.ts';
import type { BrowseFolders } from './folders.ts';
import MagiciansFolderPicker from './MagiciansFolderPicker.vue';

afterEach(cleanUp);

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

  it.each([
    ['C:\\Users', 'C:\\Users\\ann\\garden', 'ann', 'C:\\Users\\ann'],
    ['C:\\', 'C:\\Users\\ann', 'Users', 'C:\\Users'],
  ])('leads back up to %s, one folder at a time', async (root, start, name, step) => {
    const listed = vi.fn<BrowseFolders>(async (path = start) => ({ root, path, folders: [] }));
    await mount(MagiciansFolderPicker, { props: { browse: listed }, attachTo: document.body });
    await click('Choose a folder');
    await click(name);
    expect(listed).toHaveBeenLastCalledWith(step);
    await click(root);
    expect(listed).toHaveBeenLastCalledWith(root);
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

  it.each([
    ['C:\\Users\\ann', 'C:\\Users\\ann\\garden'],
    ['C:\\', 'C:\\garden'],
    ['C:/', 'C:/garden'],
    ['\\\\nas\\share', '\\\\nas\\share\\garden'],
    ['/', '/garden'],
  ])('finds in %s that %s is a PROJECT folder', async (around, path) => {
    const entry = { name: 'garden', path, project: true, empty: false };
    const listed = vi.fn<BrowseFolders>(async () => ({
      root: around,
      path: around,
      folders: [entry],
    }));
    const picker = await mount(MagiciansFolderPicker, {
      props: { browse: listed, pick: 'project', native: { pickFolder: async () => path } },
      attachTo: document.body,
    });
    await click('Choose a PROJECT folder');
    expect(listed).toHaveBeenLastCalledWith(around);
    expect(lastValue(picker)).toBe(path);
  });

  it.each([
    ['C:\\Users\\ann', 'C:\\Users\\ann\\home'],
    ['C:\\', 'C:\\home'],
    ['/', '/home'],
  ])('names a new folder in %s as %s', async (path, made) => {
    const listed: BrowseFolders = async () => ({ root: path, path, folders: [] });
    const picker = await mount(MagiciansFolderPicker, {
      props: {
        browse: listed,
        pick: 'new',
        newName: 'home',
        native: { pickFolder: async () => path },
      },
      attachTo: document.body,
    });
    await click('Choose where the new folder goes');
    expect(lastValue(picker)).toBe(made);
  });

  it('looks for a shared folder of a server in no folder above it', async () => {
    const path = '\\\\nas\\garden';
    const listed = vi.fn<BrowseFolders>(async () => ({ root: path, path, folders: [] }));
    await mount(MagiciansFolderPicker, {
      props: { browse: listed, pick: 'project', native: { pickFolder: async () => path } },
      attachTo: document.body,
    });
    await click('Choose a PROJECT folder');
    expect(listed.mock.calls).toEqual([[path]]);
  });

  it('shows why the dialog failed beside what the new folder will be', async () => {
    const pickFolder = vi.fn<() => Promise<string | undefined>>();
    const picker = await mount(MagiciansFolderPicker, {
      props: { browse, pick: 'new', newName: 'home', native: { pickFolder } },
      attachTo: document.body,
    });
    pickFolder.mockResolvedValueOnce('/s/projects');
    await click('Choose where the new folder goes');
    pickFolder.mockRejectedValueOnce(new Error('The dialog did not open'));
    await click('Choose another folder');
    expect(picker.text()).toContain('The dialog did not open');
    expect(picker.text()).toContain('It will make /s/projects/home');
    await picker.setProps({ newName: 'full' });
    await settle();
    expect(picker.findAll('[role="alert"]').map((alert) => alert.text())).toEqual([
      'The dialog did not open',
      '/s/projects/full is already there, with things in it. Choose another place or name.',
    ]);
  });

  it('says why the system dialog failed, and keeps the folder chosen before', async () => {
    const pickFolder = vi.fn<() => Promise<string | undefined>>();
    const picker = await mount(MagiciansFolderPicker, {
      props: { browse, native: { pickFolder } },
      attachTo: document.body,
    });
    pickFolder.mockRejectedValueOnce(new Error('The dialog did not open'));
    await click('Choose a folder');
    expect(picker.find('[role="alert"]').text()).toBe('The dialog did not open');
    expect(picker.text()).toContain('No folder chosen yet');
    pickFolder.mockResolvedValueOnce('/s/projects');
    await click('Choose a folder');
    expect(picker.find('[role="alert"]').exists()).toBe(false);
    pickFolder.mockRejectedValueOnce(new Error('The dialog did not open'));
    await click('Choose another folder');
    expect(picker.find('[role="alert"]').text()).toBe('The dialog did not open');
    expect(lastValue(picker)).toBe('/s/projects');
    // The next try takes the error away, whether or not the person picks a folder.
    pickFolder.mockResolvedValueOnce(undefined);
    await click('Choose another folder');
    expect(picker.find('[role="alert"]').exists()).toBe(false);
    expect(lastValue(picker)).toBe('/s/projects');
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
