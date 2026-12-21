import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansPanelCollapse from './MagiciansPanelCollapse.vue';

const meta: Meta<typeof MagiciansPanelCollapse> = {
  title: 'Windowing/MagiciansPanelCollapse',
  component: MagiciansPanelCollapse,
};
export default meta;

/** In the last group open in the window, the button is disabled, and says why. */
export const Main: StoryObj<typeof MagiciansPanelCollapse> = {
  args: { canCollapse: true },
};
