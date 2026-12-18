import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansTip from './MagiciansTip.vue';

const meta: Meta<typeof MagiciansTip> = {
  title: 'Onboarding/MagiciansTip',
  component: MagiciansTip,
};
export default meta;

export const Tip: StoryObj<typeof MagiciansTip> = {
  render: () => ({
    components: { MagiciansTip },
    template:
      '<MagiciansTip :open="true" title="Your to-do panel" description="Onboarding steps wait here.">Click a to-do to start it.</MagiciansTip>',
  }),
};
