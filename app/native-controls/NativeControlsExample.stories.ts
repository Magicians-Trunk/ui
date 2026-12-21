import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { exampleOf } from '../../.storybook/example.ts';
import NativeControlsExample from './NativeControlsExample.vue';
import code from './NativeControlsExample.vue?raw';

const meta: Meta<typeof NativeControlsExample> = {
  title: 'Native controls/Example',
  component: NativeControlsExample,
  parameters: exampleOf(code, 'native-controls'),
};
export default meta;

/**
 * The settings of an editor. The page beside them shows each change.
 */
export const Example: StoryObj<typeof NativeControlsExample> = {};
