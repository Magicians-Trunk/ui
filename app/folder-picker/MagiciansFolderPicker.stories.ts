import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansFolderPicker from '../app/components/MagiciansFolderPicker.vue';
import type { BrowseFolders } from '../app/types/folders.ts';

/** A shared folder with a projects folder, one PROJECT in it, and an empty folder. */
const tree: Record<string, { name: string; project?: boolean; empty?: boolean }[]> = {
  '/Users/ann': [{ name: 'projects' }, { name: 'Pictures' }],
  '/Users/ann/projects': [
    { name: 'garden', project: true },
    { name: 'new-home', empty: true },
  ],
  '/Users/ann/Pictures': [],
};
const browse: BrowseFolders = async (path = '/Users/ann') => {
  const entries = tree[path];
  if (!entries) {
    throw new Error(`There is no folder ${path}`);
  }
  return {
    root: '/Users/ann',
    path,
    ...(path !== '/Users/ann' && { parent: path.slice(0, path.lastIndexOf('/')) }),
    folders: entries.map(({ name, project = false, empty = false }) => ({
      name,
      path: `${path}/${name}`,
      project,
      empty,
    })),
  };
};

const meta: Meta<typeof MagiciansFolderPicker> = {
  title: 'Forms/MagiciansFolderPicker',
  component: MagiciansFolderPicker,
  args: { browse },
};
export default meta;

type Story = StoryObj<typeof MagiciansFolderPicker>;

/** Where a new PROJECT folder goes: the value is the new folder, which the short name names. */
export const NewFolder: Story = { args: { pick: 'new', newName: 'my-home' } };
/** An existing PROJECT folder: the person can choose only folders with a TRUNK CONFIG. */
export const ProjectFolder: Story = { args: { pick: 'project' } };
/** Any folder. */
export const AnyFolder: Story = { args: { pick: 'any' } };
