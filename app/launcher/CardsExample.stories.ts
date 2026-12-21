import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { exampleOf } from '../../.storybook/example.ts';
import CardsExample from './CardsExample.vue';
import code from './CardsExample.vue?raw';

const meta: Meta<typeof CardsExample> = {
  title: 'Cards/Example',
  component: CardsExample,
  parameters: exampleOf(code, 'launcher'),
};
export default meta;

/**
 * The home page of a Launcher. An install from the catalog adds its SERVICE to the list.
 */
export const Example: StoryObj<typeof CardsExample> = {};
