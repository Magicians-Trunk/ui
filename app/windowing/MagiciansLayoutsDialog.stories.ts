import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { createLayout } from './layout.ts';
import MagiciansLayoutsDialog from './MagiciansLayoutsDialog.vue';
import { DEFAULT_LAYOUT } from './saved-layouts.ts';

const meta: Meta<typeof MagiciansLayoutsDialog> = {
  title: 'Windowing/MagiciansLayoutsDialog',
  component: MagiciansLayoutsDialog,
};
export default meta;

/** Nobody can delete a built-in layout, and its button says why. */
export const Main: StoryObj<typeof MagiciansLayoutsDialog> = {
  args: {
    open: true,
    app: 'GrimSpec',
    builtIn: [DEFAULT_LAYOUT, 'Review'],
    saved: [{ name: 'Writing', layout: createLayout() }],
    description: 'Save how this window is laid out under a name, and restore a saved layout.',
  },
};
