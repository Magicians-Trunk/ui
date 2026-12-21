import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansTreeFold from './MagiciansTreeFold.vue';

const meta: Meta<typeof MagiciansTreeFold> = {
  title: 'Tree and reader/MagiciansTreeFold',
  component: MagiciansTreeFold,
};
export default meta;

/** A row that holds nothing keeps the button's room. */
export const Main: StoryObj<typeof MagiciansTreeFold> = {
  args: { open: false, holds: true, says: 'Opens Guide' },
};
