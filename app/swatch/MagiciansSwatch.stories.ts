import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansSwatch from './MagiciansSwatch.vue';

const meta: Meta<typeof MagiciansSwatch> = {
  title: 'Forms/MagiciansSwatch',
  component: MagiciansSwatch,
  argTypes: { colour: { control: 'color' } },
};
export default meta;

/** A label's colour, as the binder and the Inspector show it. */
export const Main: StoryObj<typeof MagiciansSwatch> = {
  args: { colour: '#7fb8f5' },
};
