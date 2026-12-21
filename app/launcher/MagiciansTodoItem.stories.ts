import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansTodoItem from './MagiciansTodoItem.vue';

const meta: Meta<typeof MagiciansTodoItem> = {
  title: 'Cards/MagiciansTodoItem',
  component: MagiciansTodoItem,
  // A to-do is an item of its panel's list.
  decorators: [() => ({ template: '<ul><story /></ul>' })],
};
export default meta;

export const Main: StoryObj<typeof MagiciansTodoItem> = {
  args: {
    todo: {
      id: 't1',
      title: 'Approve the Jellyfin install',
      for: { person: 'u1' },
      project: 'Home',
      link: 'https://orch.example.test/changes/1',
    },
  },
};
