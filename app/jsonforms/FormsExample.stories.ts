import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { exampleOf } from '../../.storybook/example.ts';
import FormsExample from './FormsExample.vue';
import code from './FormsExample.vue?raw';

const meta: Meta<typeof FormsExample> = {
  title: 'Forms/Example',
  component: FormsExample,
  parameters: exampleOf(code, 'jsonforms'),
};
export default meta;

/**
 * A wizard that restores a SERVICE from a backup. The garden backup asks for a passphrase, and a
 * wrong one shows how the page says that the wizard failed.
 */
export const Example: StoryObj<typeof FormsExample> = {};
