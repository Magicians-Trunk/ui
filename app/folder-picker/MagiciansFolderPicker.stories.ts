import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansFolderPicker from './MagiciansFolderPicker.vue';
import type { BrowseFolders } from './folders.ts';

/** The made-up home folder, which is the shared folder. */
const home = '/Users/ann';

/** A shared folder with a projects folder, one PROJECT in it, and an empty folder. */
const tree: Record<string, { name: string; project?: boolean; empty?: boolean }[]> = {
  [home]: [{ name: 'projects' }, { name: 'Pictures' }],
  [`${home}/projects`]: [
    { name: 'garden', project: true },
    { name: 'new-home', empty: true },
  ],
  [`${home}/Pictures`]: [],
};
const browse: BrowseFolders = async (path = home) => {
  const entries = tree[path];
  if (!entries) {
    throw new Error(`There is no folder ${path}`);
  }
  return {
    root: home,
    path,
    ...(path !== home && { parent: path.slice(0, path.lastIndexOf('/')) }),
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

/**
 * `new` picks where a new folder goes, by its short name. `project` picks a folder with a TRUNK
 * CONFIG, and `any` picks any folder.
 */
export const Main: StoryObj<typeof MagiciansFolderPicker> = {
  args: { pick: 'new', newName: 'my-home', disabled: false },
};
