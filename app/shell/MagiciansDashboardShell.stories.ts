import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import UButton from '@nuxt/ui/components/Button.vue';
import UDashboardNavbar from '@nuxt/ui/components/DashboardNavbar.vue';
import UDashboardPanel from '@nuxt/ui/components/DashboardPanel.vue';
import MagiciansDashboardShell from './MagiciansDashboardShell.vue';

const meta: Meta<typeof MagiciansDashboardShell> = {
  title: 'Dashboard frame/MagiciansDashboardShell',
  component: MagiciansDashboardShell,
  // The frame mounts the page's one tooltip itself.
  parameters: { ownTooltip: true },
};
export default meta;

/** The wizards are in the column on the left, which starts collapsed to its strip. One that can't run now says why. */
export const Main: StoryObj<typeof MagiciansDashboardShell> = {
  args: {
    title: 'Workgraph Service',
    items: [
      [
        { label: 'Initiatives', icon: 'i-lucide-network', to: '/' },
        { label: 'Playground', icon: 'i-lucide-square-terminal', to: '/playground' },
      ],
    ],
    wizards: [
      { label: 'Create an initiative', icon: 'i-lucide-wand-sparkles', to: '/wizards/a' },
      {
        label: "Change a node's label, kind, issue, milestone, state or clarity",
        icon: 'i-lucide-wand-sparkles',
        to: '/wizards/b',
      },
      {
        label: "Add an entry to a node's worklog",
        icon: 'i-lucide-wand-sparkles',
        to: '/wizards/c',
        'aria-disabled': 'true',
        title: 'Sign in to add to a worklog',
      },
    ],
    links: [{ title: 'OpenBao', url: 'https://openbao.example.test/ui/' }],
    launcher: 'https://launcher.example.test:9443/',
  },
  render: (args) => ({
    components: { MagiciansDashboardShell, UButton, UDashboardNavbar, UDashboardPanel },
    setup: () => ({ args }),
    template: `<MagiciansDashboardShell v-bind="args">
      <template #account><UButton label="Sign out" icon="i-lucide-log-out" variant="ghost" /></template>
      <UDashboardPanel id="home">
        <template #header><UDashboardNavbar title="Initiatives" /></template>
        <template #body><p>The page.</p></template>
      </UDashboardPanel>
    </MagiciansDashboardShell>`,
  }),
};
