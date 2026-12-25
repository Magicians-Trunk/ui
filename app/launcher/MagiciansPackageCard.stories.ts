import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansPackageCard from './MagiciansPackageCard.vue';

const meta: Meta<typeof MagiciansPackageCard> = {
  title: 'Cards/MagiciansPackageCard',
  component: MagiciansPackageCard,
  args: {
    name: 'Wiki',
    description: 'Pages that a team writes together.',
    version: '2.0.0',
    status: 'available',
    source: 'open-source',
  },
};
export default meta;

export const Main: StoryObj<typeof MagiciansPackageCard> = {};

export const Installed: StoryObj<typeof MagiciansPackageCard> = { args: { status: 'installed' } };

export const OurPackage: StoryObj<typeof MagiciansPackageCard> = { args: { source: 'ours' } };

export const IncludesPayments: StoryObj<typeof MagiciansPackageCard> = { args: { payments: true } };

export const IncludesAiFeatures: StoryObj<typeof MagiciansPackageCard> = { args: { ai: true } };
