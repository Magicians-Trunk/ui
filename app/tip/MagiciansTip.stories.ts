import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansTip from './MagiciansTip.vue';

const meta: Meta<typeof MagiciansTip> = {
  title: 'Onboarding/MagiciansTip',
  component: MagiciansTip,
};
export default meta;

export const Main: StoryObj<typeof MagiciansTip> = {
  args: { open: true, title: 'Your to-do panel', description: 'Onboarding steps wait here.' },
  render: (args) => ({
    components: { MagiciansTip },
    setup: () => ({ args }),
    template: '<MagiciansTip v-bind="args">Click a to-do to start it.</MagiciansTip>',
  }),
};
