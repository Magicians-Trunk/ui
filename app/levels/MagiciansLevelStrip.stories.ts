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
