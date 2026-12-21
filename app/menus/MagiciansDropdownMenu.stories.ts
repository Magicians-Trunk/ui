import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import UButton from '@nuxt/ui/components/Button.vue';
import { menuItems } from '../../.storybook/menu-items.ts';
import MagiciansDropdownMenu from './MagiciansDropdownMenu.vue';

// Storybook's types have no form for a generic component, so this one's `Meta` names none.
const meta: Meta = {
  title: 'Menus/MagiciansDropdownMenu',
  component: MagiciansDropdownMenu,
};
export default meta;

export const Main: StoryObj<typeof MagiciansDropdownMenu> = {
  args: { items: menuItems },
  render: (args) => ({
    components: { MagiciansDropdownMenu, UButton },
    setup: () => ({ args }),
    template: `
      <MagiciansDropdownMenu v-bind="args">
        <UButton label="Actions" title="Opens the document's actions" />
      </MagiciansDropdownMenu>`,
  }),
};
