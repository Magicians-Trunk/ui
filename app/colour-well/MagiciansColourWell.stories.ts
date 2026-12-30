import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansColourWell from './MagiciansColourWell.vue';

const meta: Meta<typeof MagiciansColourWell> = {
  title: 'Native controls/MagiciansColourWell',
  component: MagiciansColourWell,
};
export default meta;

/** The colour of a label. */
export const Main: StoryObj<typeof MagiciansColourWell> = {
  args: { colour: '#3b82f6', label: 'Colour of Draft', says: 'Chooses the colour of Draft' },
};
