import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansTip from '../app/components/MagiciansTip.vue';
import MagiciansTypewriter from '../app/components/MagiciansTypewriter.vue';

const meta: Meta<typeof MagiciansTypewriter> = {
  title: 'Onboarding/MagiciansTypewriter',
  component: MagiciansTypewriter,
};
export default meta;

export const Typing: StoryObj<typeof MagiciansTypewriter> = {
  args: {
    text: 'Corporations have leveraged several "Magicians Secrets" about software infrastructure for years.',
  },
};

export const Tip: StoryObj<typeof MagiciansTip> = {
  render: () => ({
    components: { MagiciansTip },
    template:
      '<MagiciansTip :open="true" title="Your to-do panel" description="Onboarding steps wait here.">Click a to-do to start it.</MagiciansTip>',
  }),
};
