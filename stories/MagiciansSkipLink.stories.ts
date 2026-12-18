import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansSkipLink from '../app/components/MagiciansSkipLink.vue';

const meta: Meta<typeof MagiciansSkipLink> = {
  title: 'Shell/MagiciansSkipLink',
  component: MagiciansSkipLink,
};
export default meta;

/** Press Tab in the story's frame to show it. */
export const SkipToTheEditor: StoryObj<typeof MagiciansSkipLink> = {
  args: { label: 'Skip to the editor', target: () => {} },
};
