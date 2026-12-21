import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansAiSpendDays from './MagiciansAiSpendDays.vue';

const meta: Meta<typeof MagiciansAiSpendDays> = {
  title: 'AI/MagiciansAiSpendDays',
  component: MagiciansAiSpendDays,
};
export default meta;

export const Main: StoryObj<typeof MagiciansAiSpendDays> = {
  args: {
    days: [
      { day: '2026-10-29', costUsd: 1.2 },
      { day: '2026-10-30', costUsd: 0 },
      { day: '2026-10-31', costUsd: 7.9 },
      { day: '2026-11-01', costUsd: 3.3821 },
    ],
  },
};
