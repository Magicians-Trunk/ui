import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { exampleOf } from '../../.storybook/example.ts';
import TooltipsExample from './TooltipsExample.vue';
import code from './TooltipsExample.vue?raw';

const meta: Meta<typeof TooltipsExample> = {
  title: 'Tooltips/Example',
  component: TooltipsExample,
  // The example mounts the page's one tooltip itself.
  parameters: { ...exampleOf(code, 'tooltip'), ownTooltip: true },
};
export default meta;

/**
 * A toolbar and a list in two tooltip groups. The settings beside them turn each group on and off.
 */
export const Example: StoryObj<typeof TooltipsExample> = {};
