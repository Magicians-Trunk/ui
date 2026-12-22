import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansPanelGutter from './MagiciansPanelGutter.vue';

const meta: Meta<typeof MagiciansPanelGutter> = {
  title: 'Windowing/MagiciansPanelGutter',
  component: MagiciansPanelGutter,
  decorators: [
    () => ({ template: '<div class="flex size-40 items-center justify-center"><story /></div>' }),
  ],
};
export default meta;

/** The edge between two panels, which a drag or the arrow keys move. */
export const Main: StoryObj<typeof MagiciansPanelGutter> = {
  args: {
    dir: 'row',
    enabled: true,
    opens: false,
    label: 'Binder width',
    resizes: 'the binder',
    share: 20,
  },
  render: (args) => ({
    components: { MagiciansPanelGutter },
    setup: () => ({ args }),
    template: `
      <MagiciansPanelGutter
        v-bind="args"
        :class="args.dir === 'row' ? 'h-full w-1.5' : 'h-1.5 w-full'"
      />`,
  }),
};
