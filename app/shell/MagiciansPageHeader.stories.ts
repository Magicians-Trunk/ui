import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import UButton from '@nuxt/ui/components/Button.vue';
import MagiciansPageHeader from '../app/components/MagiciansPageHeader.vue';

const meta: Meta<typeof MagiciansPageHeader> = {
  title: 'Shell/MagiciansPageHeader',
  component: MagiciansPageHeader,
};
export default meta;

type Story = StoryObj<typeof MagiciansPageHeader>;

export const Title: Story = { args: { title: 'Optional SERVICEs' } };

export const WithActions: Story = {
  render: (args) => ({
    components: { MagiciansPageHeader, UButton },
    setup: () => ({ args }),
    template: `
      <MagiciansPageHeader v-bind="args">
        <template #actions><UButton label="Add a PROJECT folder" /></template>
      </MagiciansPageHeader>`,
  }),
  args: { title: 'PROJECTs' },
};
