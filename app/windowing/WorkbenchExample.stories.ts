import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { exampleOf } from '../../.storybook/example.ts';
import WorkbenchExample from './WorkbenchExample.vue';
import code from './WorkbenchExample.vue?raw';

const meta: Meta<typeof WorkbenchExample> = {
  title: 'Windowing/Example',
  component: WorkbenchExample,
  parameters: exampleOf(code, 'windowing'),
};
export default meta;

/**
 * A Workbench with two side bars, a panel and an editor area. Drag its tabs and its sashes, fold
 * its groups, and save its layouts.
 */
export const Example: StoryObj<typeof WorkbenchExample> = {};
