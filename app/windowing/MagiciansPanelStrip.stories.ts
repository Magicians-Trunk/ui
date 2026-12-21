import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansPanelStrip from './MagiciansPanelStrip.vue';

const meta: Meta<typeof MagiciansPanelStrip> = {
  title: 'Windowing/MagiciansPanelStrip',
  component: MagiciansPanelStrip,
  decorators: [() => ({ template: '<div class="flex h-80"><story /></div>' })],
};
export default meta;

/** Each tab's button brings the group back on that tab. With no tabs, the strip is one button. */
export const Main: StoryObj<typeof MagiciansPanelStrip> = {
  args: {
    label: 'Secondary Side Bar',
    says: 'Brings back the Secondary Side Bar',
    upright: true,
    tabs: [
      { id: 'details', title: 'Inspector' },
      { id: 'history', title: 'History' },
      { id: 'compile', title: 'Compile' },
    ],
  },
};
