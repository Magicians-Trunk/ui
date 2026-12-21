import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { menuItems } from '../../.storybook/menu-items.ts';
import MagiciansContextMenu from './MagiciansContextMenu.vue';

// Storybook's types have no form for a generic component, so this one's `Meta` names none.
const meta: Meta = {
  title: 'Menus/MagiciansContextMenu',
  component: MagiciansContextMenu,
};
export default meta;

export const Main: StoryObj<typeof MagiciansContextMenu> = {
  args: { items: menuItems },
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
