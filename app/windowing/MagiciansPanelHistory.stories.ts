import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansPanelHistory from './MagiciansPanelHistory.vue';

const meta: Meta<typeof MagiciansPanelHistory> = {
  title: 'Windowing/MagiciansPanelHistory',
  component: MagiciansPanelHistory,
};
export default meta;

/** A right-click on Back lists its two steps. */
export const Main: StoryObj<typeof MagiciansPanelHistory> = {
  args: { back: ['Install', 'Overview'], forward: ['Settings'], backKeys: '⌘[', forwardKeys: '⌘]' },
};

/** With nowhere to go, each button is disabled, and its tooltip says why. */
export const Nowhere: StoryObj<typeof MagiciansPanelHistory> = {
  args: { back: [], forward: [], backKeys: undefined, forwardKeys: undefined },
};
