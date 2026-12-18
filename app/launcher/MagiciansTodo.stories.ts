import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansTodoPanel from '../app/components/MagiciansTodoPanel.vue';

const meta: Meta<typeof MagiciansTodoPanel> = {
  title: 'Launcher/MagiciansTodoPanel',
  component: MagiciansTodoPanel,
};
export default meta;
type Story = StoryObj<typeof MagiciansTodoPanel>;

export const WithTodos: Story = {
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

export const Empty: Story = { args: { todos: [] } };
