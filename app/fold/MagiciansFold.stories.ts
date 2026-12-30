import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansFold from './MagiciansFold.vue';

const meta: Meta<typeof MagiciansFold> = {
  title: 'Panels/MagiciansFold',
  component: MagiciansFold,
};
export default meta;

/** The output of a command, behind its line. */
export const Main: StoryObj<typeof MagiciansFold> = {
  args: { label: 'Show the output', says: 'Shows or hides what the command printed' },
  render: (args) => ({
    components: { MagiciansFold },
    setup: () => ({ args }),
    template: `
      <MagiciansFold v-bind="args">
        <pre class="mt-1 text-xs">Wrote 3 files</pre>
      </MagiciansFold>`,
  }),
};
