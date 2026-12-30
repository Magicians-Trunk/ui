import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansTextLink from './MagiciansTextLink.vue';

const meta: Meta<typeof MagiciansTextLink> = {
  title: 'Panels/MagiciansTextLink',
  component: MagiciansTextLink,
};
export default meta;

/** The title of a document in a sentence. */
export const Main: StoryObj<typeof MagiciansTextLink> = {
  args: { says: 'Opens Install' },
  render: (args) => ({
    components: { MagiciansTextLink },
    setup: () => ({ args }),
    template: `
      <p class="text-sm">
        The commit changed <MagiciansTextLink v-bind="args">Install</MagiciansTextLink>.
      </p>`,
  }),
};
