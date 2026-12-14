import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { useToast } from '@nuxt/ui/composables';
import MagiciansApp from '../app/components/MagiciansApp.vue';

/**
 * Every story already sits in `MagiciansApp`, as every app's page does. So a story shows only the
 * page, and what `MagiciansApp` gives it.
 */
const meta: Meta<typeof MagiciansApp> = {
  title: 'Shell/MagiciansApp',
  component: MagiciansApp,
};
export default meta;

/** A drag across the toast's words chooses them to copy. Its close button has a tooltip. */
export const AToast: StoryObj<typeof MagiciansApp> = {
  render: () => ({
    setup() {
      useToast().add({ title: 'First could not be saved: the disk is full.', duration: 0 });
    },
    template: '<div />',
  }),
};
