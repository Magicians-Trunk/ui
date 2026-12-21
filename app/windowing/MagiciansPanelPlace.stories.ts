import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansPanelPlace from './MagiciansPanelPlace.vue';

const meta: Meta<typeof MagiciansPanelPlace> = {
  title: 'Windowing/MagiciansPanelPlace',
  component: MagiciansPanelPlace,
};
export default meta;

/**
 * A group of panels beside the document. While it is collapsed, its strip shows instead. In a
 * window less than 64rem wide it is a drawer, which `open` slides over the page.
 */
export const Main: StoryObj<typeof MagiciansPanelPlace> = {
  args: {
    id: 'side',
    side: 'right',
    upright: true,
    collapsed: false,
    open: false,
    fills: false,
    place: { width: '16rem', height: '20rem' },
    label: 'Inspector',
    says: 'Brings back Inspector',
    ui: {
      header: 'shrink-0 border-b border-default p-2 text-sm font-medium',
      body: 'flex-1 overflow-y-auto p-2 text-sm',
      footer: 'shrink-0 border-t border-default p-2 text-xs text-muted',
    },
    waiting: undefined,
  },
  render: (args) => ({
    components: { MagiciansPanelPlace },
    setup: () => ({ args }),
    template: `
      <MagiciansPanelPlace v-bind="args">
        <template #header>Inspector</template>
        <p>The document's details.</p>
        <template #footer>120 words</template>
      </MagiciansPanelPlace>`,
  }),
};
