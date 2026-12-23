import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansLevelStrip from './MagiciansLevelStrip.vue';

const meta: Meta<typeof MagiciansLevelStrip> = {
  title: 'Levels/MagiciansLevelStrip',
  component: MagiciansLevelStrip,
};
export default meta;

export const Main: StoryObj<typeof MagiciansLevelStrip> = {
  args: { level: 'learning', pageFollows: true },
};

/** A level that the page does not offer is disabled, and its tooltip says why. */
export const NotOffered: StoryObj<typeof MagiciansLevelStrip> = {
  args: {
    level: 'learning',
    levelsNotOffered: { tinkering: 'This page shows the same at Tinkering as at Learning.' },
  },
};
