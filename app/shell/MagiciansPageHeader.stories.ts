import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import UButton from '@nuxt/ui/components/Button.vue';
import MagiciansPageHeader from './MagiciansPageHeader.vue';

const meta: Meta<typeof MagiciansPageHeader> = {
  title: 'Dashboard frame/MagiciansPageHeader',
  component: MagiciansPageHeader,
};
export default meta;

export const Main: StoryObj<typeof MagiciansPageHeader> = {
  args: { title: 'PROJECTs', description: 'Each PROJECT folder on this install' },
  render: (args) => ({
    components: { MagiciansPageHeader, UButton },
    setup: () => ({ args }),
    template: `
      <MagiciansPageHeader v-bind="args">
        <template #actions>
          <UButton label="Add a PROJECT folder" title="Adds a folder that holds a PROJECT" />
        </template>
      </MagiciansPageHeader>`,
  }),
};
