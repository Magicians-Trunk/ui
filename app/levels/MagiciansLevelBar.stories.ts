import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansLevelBar from './MagiciansLevelBar.vue';

const meta: Meta<typeof MagiciansLevelBar> = {
  title: 'Levels/MagiciansLevelBar',
  component: MagiciansLevelBar,
};
export default meta;

/** A choice of a level stays for the next visit, as in a plain browser. */
export const Main: StoryObj<typeof MagiciansLevelBar> = {};
