import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { exampleOf } from '../../.storybook/example.ts';
import PreviewTabsExample from './PreviewTabsExample.vue';
import code from './PreviewTabsExample.vue?raw';

const meta: Meta<typeof PreviewTabsExample> = {
  title: 'Windowing/Preview tabs example',
  component: PreviewTabsExample,
  parameters: exampleOf(code, 'windowing'),
};
export default meta;

/**
 * An editor group with more tabs than fit, and a list that opens each document as a preview. A
 * double click, Keep Open in the tab's right-click menu, or its keys keep the preview.
 */
export const Example: StoryObj<typeof PreviewTabsExample> = {};
