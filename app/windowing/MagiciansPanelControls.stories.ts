import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansPanelControls from './MagiciansPanelControls.vue';

const meta: Meta<typeof MagiciansPanelControls> = {
  title: 'Windowing/MagiciansPanelControls',
  component: MagiciansPanelControls,
};
export default meta;

/** With a `reason`, the tab stays in the window, and the button says why. */
export const Main: StoryObj<typeof MagiciansPanelControls> = {
  args: { canPopOut: true, reason: undefined, keys: undefined },
};
