import type { Preview } from '@storybook-vue/nuxt';
import MagiciansApp from '../app/components/MagiciansApp.vue';
import MagiciansTooltip from '../app/components/MagiciansTooltip.vue';

/**
 * Every story sits in `MagiciansApp`, as every app's page does, so its toasts work as they do in an
 * app. The page's one tooltip shows each `title`, as in every app. A story that mounts its own, such
 * as the dashboard frame's, sets `ownTooltip`, so the page never has two. Nuxt resolves a component
 * only in a compiled template, so this runtime template names the two it uses.
 */
const preview: Preview = {
  decorators: [
    (_, { parameters }) => ({
      components: { MagiciansApp, MagiciansTooltip },
      setup: () => ({ tooltip: parameters.ownTooltip !== true }),
      template: '<MagiciansApp><story /><MagiciansTooltip v-if="tooltip" /></MagiciansApp>',
    }),
  ],
};

export default preview;
