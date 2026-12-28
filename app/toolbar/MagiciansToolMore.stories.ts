import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansToolMore from './MagiciansToolMore.vue';

const meta: Meta<typeof MagiciansToolMore> = {
  title: 'Toolbar/MagiciansToolMore',
  component: MagiciansToolMore,
  args: {
    items: [
      { label: 'Bold', icon: 'i-lucide-bold', type: 'checkbox', checked: true },
      { label: 'Italic', icon: 'i-lucide-italic', type: 'checkbox', checked: false },
      { label: 'No Style', icon: 'i-lucide-remove-formatting', title: 'Takes Mark off the text' },
    ],
  },
};
export default meta;

export const Main: StoryObj<typeof MagiciansToolMore> = {};
