import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import UButton from '@nuxt/ui/components/Button.vue';
import UDashboardGroup from '@nuxt/ui/components/DashboardGroup.vue';
import MagiciansPagePanel from './MagiciansPagePanel.vue';

const meta: Meta<typeof MagiciansPagePanel> = {
  title: 'Dashboard frame/MagiciansPagePanel',
  component: MagiciansPagePanel,
};
export default meta;

export const Main: StoryObj<typeof MagiciansPagePanel> = {
  args: { id: 'home', title: 'PROJECTs' },
  render: (args) => ({
    components: { MagiciansPagePanel, UButton, UDashboardGroup },
    setup: () => ({ args }),
    template: `<UDashboardGroup><MagiciansPagePanel v-bind="args">
      <template #right><UButton label="Create a PROJECT" icon="i-lucide-folder-plus" /></template>
      <p>The page.</p>
    </MagiciansPagePanel></UDashboardGroup>`,
  }),
};
