import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansSkipLink from './MagiciansSkipLink.vue';

const meta: Meta<typeof MagiciansSkipLink> = {
  title: 'Dashboard frame/MagiciansSkipLink',
  component: MagiciansSkipLink,
};
export default meta;

/** Press Tab in the story's frame to show it. */
export const Main: StoryObj<typeof MagiciansSkipLink> = {
  args: { label: 'Skip to the editor', target: () => {} },
};
