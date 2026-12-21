import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansTypewriter from './MagiciansTypewriter.vue';

const meta: Meta<typeof MagiciansTypewriter> = {
  title: 'Onboarding/MagiciansTypewriter',
  component: MagiciansTypewriter,
};
export default meta;

export const Main: StoryObj<typeof MagiciansTypewriter> = {
  args: {
    text: 'Corporations have leveraged several "Magicians Secrets" about software infrastructure for years.',
    speed: 18,
    instant: false,
  },
};
