import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { useArgs } from 'storybook/preview-api';
import MagiciansAiToggle from './MagiciansAiToggle.vue';

const meta: Meta<typeof MagiciansAiToggle> = {
  title: 'AI/MagiciansAiToggle',
  component: MagiciansAiToggle,
};
export default meta;

export const Main: StoryObj<typeof MagiciansAiToggle> = {
  args: { state: 'on', unavailable: undefined, note: undefined, hidden: false },
  render: (args) => {
    const [, updateArgs] = useArgs();
    return {
      components: { MagiciansAiToggle },
      setup: () => ({ args, updateArgs }),
      template: `
        <MagiciansAiToggle
          v-bind="args"
          @turn-off="updateArgs({ state: 'off' })"
          @turn-on="updateArgs({ state: 'on' })"
        />`,
    };
  },
};
