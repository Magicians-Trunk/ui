import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansSwatch from '../app/components/MagiciansSwatch.vue';

const meta: Meta<typeof MagiciansSwatch> = {
  title: 'Forms/MagiciansSwatch',
  component: MagiciansSwatch,
  argTypes: { colour: { control: 'color' } },
};
export default meta;

/** A label's colour, as the binder and the Inspector show it. */
export const Coloured: StoryObj<typeof MagiciansSwatch> = { args: { colour: '#7fb8f5' } };

/** A pale colour, kept in sight by its ring. */
export const Pale: StoryObj<typeof MagiciansSwatch> = { args: { colour: '#fdb3bb' } };
