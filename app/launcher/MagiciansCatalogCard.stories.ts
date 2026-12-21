import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansCatalogCard from './MagiciansCatalogCard.vue';

const meta: Meta<typeof MagiciansCatalogCard> = {
  title: 'Cards/MagiciansCatalogCard',
  component: MagiciansCatalogCard,
};
export default meta;

export const Main: StoryObj<typeof MagiciansCatalogCard> = {
  args: {
    name: 'Ai@Home',
    description: 'Host your own models.',
    version: '0.1.0',
    icon: 'i-lucide-brain',
    status: 'available',
    action: 'Install',
  },
};
