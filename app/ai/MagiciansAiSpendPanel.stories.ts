import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansAiSpendPanel from './MagiciansAiSpendPanel.vue';

const meta: Meta<typeof MagiciansAiSpendPanel> = {
  title: 'AI/MagiciansAiSpendPanel',
  component: MagiciansAiSpendPanel,
};
export default meta;

export const Main: StoryObj<typeof MagiciansAiSpendPanel> = {
  args: {
    totalUsd: 12.4821,
    groupedBy: 'model',
    rows: [
      { name: 'bedrock/global.anthropic.claude-opus-5-5', calls: 214, costUsd: 10.12 },
      { name: 'gemini/gemini-a', calls: 51, costUsd: 2.3621 },
      { name: 'ollama/llama3.2:1b', calls: 9, costUsd: 0 },
    ],
    budgets: [
      { alias: 'trunk', spendUsd: 0.42, budgetUsd: 5 },
      { alias: 'project-game-stats', spendUsd: 18.5, budgetUsd: 20 },
      { alias: 'ann-claude-code', spendUsd: 3.1, budgetUsd: null },
    ],
    daily: [
      { day: '2026-10-29', costUsd: 1.2 },
      { day: '2026-10-30', costUsd: 0 },
      { day: '2026-10-31', costUsd: 7.9 },
      { day: '2026-11-01', costUsd: 3.3821 },
    ],
  },
};

/** While the page fetches what each day cost, a skeleton keeps the bars' place. */
export const LoadingDays: StoryObj<typeof MagiciansAiSpendPanel> = {
  args: { ...Main.args, daily: 'loading' },
};
