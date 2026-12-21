import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import UButton from '@nuxt/ui/components/Button.vue';
import MagiciansDropdownMenu from './MagiciansDropdownMenu.vue';

// Storybook's types have no form for a generic component, so this one's `Meta` names none.
const meta: Meta = {
  title: 'Menus/MagiciansDropdownMenu',
  component: MagiciansDropdownMenu,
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

export const Main: StoryObj<typeof MagiciansDropdownMenu> = {
  args: { items },
  render: (args) => ({
    components: { MagiciansDropdownMenu, UButton },
    setup: () => ({ args }),
    template: `
      <MagiciansDropdownMenu v-bind="args">
        <UButton label="Actions" title="Opens the document's actions" />
      </MagiciansDropdownMenu>`,
  }),
};
