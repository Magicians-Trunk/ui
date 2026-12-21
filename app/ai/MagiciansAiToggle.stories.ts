import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansAiToggle from './MagiciansAiToggle.vue';

const meta: Meta<typeof MagiciansAiToggle> = {
  title: 'AI/MagiciansAiToggle',
  component: MagiciansAiToggle,
};
export default meta;

export const Main: StoryObj<typeof MagiciansAiToggle> = {
  args: { state: 'on', unavailable: undefined, note: undefined, hidden: false },
};
