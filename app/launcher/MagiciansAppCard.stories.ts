import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansAppCard from './MagiciansAppCard.vue';

const meta: Meta<typeof MagiciansAppCard> = {
  title: 'Cards/MagiciansAppCard',
  component: MagiciansAppCard,
  args: {
    name: 'Wiki',
    description: 'Pages that a team writes together.',
    version: '2.0.0',
    status: 'available',
    source: 'open-source',
  },
};
export default meta;

export const Main: StoryObj<typeof MagiciansAppCard> = {};

export const Installed: StoryObj<typeof MagiciansAppCard> = { args: { status: 'installed' } };

export const OurPackage: StoryObj<typeof MagiciansAppCard> = { args: { source: 'ours' } };

export const IncludesPayments: StoryObj<typeof MagiciansAppCard> = { args: { payments: true } };

export const IncludesAiFeatures: StoryObj<typeof MagiciansAppCard> = { args: { ai: true } };
