import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { exampleOf } from '../../.storybook/example.ts';
import ReaderExample from './ReaderExample.vue';
import code from './ReaderExample.vue?raw';

const meta: Meta<typeof ReaderExample> = {
  title: 'Tree and reader/Example',
  component: ReaderExample,
  parameters: exampleOf(code, 'reader'),
};
export default meta;

/**
 * A guide whose Pages panel is a tree. The headings of the page are in the other panel.
 */
export const Example: StoryObj<typeof ReaderExample> = {};
