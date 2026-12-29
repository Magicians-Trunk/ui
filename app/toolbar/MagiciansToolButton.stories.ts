import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansToolButton from './MagiciansToolButton.vue';

const meta: Meta<typeof MagiciansToolButton> = {
  title: 'Toolbar/MagiciansToolButton',
  component: MagiciansToolButton,
  args: {
    icon: 'i-lucide-trash-2',
    label: 'Move to Trash',
    says: 'Moves the document to the Trash',
  },
};
export default meta;

export const Main: StoryObj<typeof MagiciansToolButton> = {};

/** With a `reason`, its icon is grey, and its tooltip says why. */
export const Disabled: StoryObj<typeof MagiciansToolButton> = {
  args: { reason: 'Choose a document to move to the Trash first' },
};

/** While its action runs, a wheel turns in place of its icon. */
export const Busy: StoryObj<typeof MagiciansToolButton> = {
  args: { icon: 'i-lucide-undo-2', label: 'Undo', says: 'Takes back the last change', busy: true },
};
