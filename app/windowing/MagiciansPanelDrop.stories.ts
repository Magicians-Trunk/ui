import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansPanelDrop from './MagiciansPanelDrop.vue';

const meta: Meta<typeof MagiciansPanelDrop> = {
  title: 'Windowing/MagiciansPanelDrop',
  component: MagiciansPanelDrop,
};
export default meta;

/** The place where a carried tab lands, with words that say what the drop does. */
export const Main: StoryObj<typeof MagiciansPanelDrop> = {
  args: {
    picture: {
      rect: { x: 160, y: 40, w: 240, h: 160 },
      marker: undefined,
      says: 'Opens beside the page',
      title: 'History',
      pointer: { x: 200, y: 80 },
    },
  },
};

/** A drag with Option held, or Control off the Mac: the tab stays, and a copy of it lands. */
export const Copy: StoryObj<typeof MagiciansPanelDrop> = {
  args: {
    picture: {
      rect: { x: 160, y: 40, w: 240, h: 160 },
      marker: undefined,
      says: 'A copy joins Notes as a tab',
      title: 'Chapter One',
      pointer: { x: 200, y: 80 },
    },
  },
};
