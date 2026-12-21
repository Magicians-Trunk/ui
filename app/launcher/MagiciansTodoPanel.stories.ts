import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansTodoPanel from './MagiciansTodoPanel.vue';

const meta: Meta<typeof MagiciansTodoPanel> = {
  title: 'Cards/MagiciansTodoPanel',
  component: MagiciansTodoPanel,
};
export default meta;

export const Main: StoryObj<typeof MagiciansTodoPanel> = {
  args: {
    todos: [
      {
        id: 't1',
        title: 'Approve the Jellyfin install',
        for: { person: 'u1' },
        project: 'Home',
        link: 'https://orch.example.test/changes/1',
      },
      {
        id: 't2',
        title: 'Read the manifesto',
        for: { group: 'admins' },
        project: 'Trunk',
        link: 'https://internal.example.test/welcome',
      },
    ],
  },
};
