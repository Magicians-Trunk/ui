import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import UButton from '@nuxt/ui/components/Button.vue';
import MagiciansTitleBar from './MagiciansTitleBar.vue';

const meta: Meta<typeof MagiciansTitleBar> = {
  title: 'Windowing/MagiciansTitleBar',
  component: MagiciansTitleBar,
};
export default meta;

/** The tooltip of the name says where the project is. */
export const Main: StoryObj<typeof MagiciansTitleBar> = {
  args: { name: 'The Garden', path: '/Users/ann/projects/garden', inset: false },
  render: (args) => ({
    components: { MagiciansTitleBar, UButton },
    setup: () => ({ args }),
    template: `
      <MagiciansTitleBar v-bind="args">
        <UButton
          aria-label="Search"
          color="neutral"
          icon="i-lucide-search"
          size="xs"
          title="Searches the project"
          variant="ghost"
        />
      </MagiciansTitleBar>`,
  }),
};
