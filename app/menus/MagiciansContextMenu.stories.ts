import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansContextMenu from './MagiciansContextMenu.vue';

// Storybook's types have no form for a generic component, so this one's `Meta` names none.
const meta: Meta = {
  title: 'Menus/MagiciansContextMenu',
  component: MagiciansContextMenu,
};
export default meta;

/** Two groups, a submenu, and an item that can't be chosen now, with its reason. */
const items = [
  [
    { label: 'Open', icon: 'i-lucide-file-text', title: 'Opens the document in a tab' },
    {
      label: 'Move to',
      icon: 'i-lucide-folder-input',
      children: [
        { label: 'Drafts', title: 'Moves the document to Drafts' },
        { label: 'Research', title: 'Moves the document to Research' },
      ],
    },
  ],
  [
    {
      label: 'Delete',
      icon: 'i-lucide-trash-2',
      disabled: true,
      title: 'The document is open in another window.',
    },
  ],
];

export const Main: StoryObj<typeof MagiciansContextMenu> = {
  args: { items },
  render: (args) => ({
    components: { MagiciansContextMenu },
    setup: () => ({ args }),
    template: `
      <MagiciansContextMenu v-bind="args">
        <div class="rounded border border-dashed border-muted p-8 text-sm">
          Right-click here for the menu.
        </div>
      </MagiciansContextMenu>`,
  }),
};
