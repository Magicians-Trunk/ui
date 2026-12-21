import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { exampleOf } from '../../.storybook/example.ts';
import MenusExample from './MenusExample.vue';
import code from './MenusExample.vue?raw';

const meta: Meta<typeof MenusExample> = {
  title: 'Menus/Example',
  component: MenusExample,
  parameters: exampleOf(code, 'menus'),
};
export default meta;

/**
 * A list of documents. Right-click a row for its menu, or open the same menu from its button.
 */
export const Example: StoryObj<typeof MenusExample> = {};
