import type { Preview } from '@storybook-vue/nuxt';
import { onUnmounted, watch } from 'vue';
import { useColorMode } from '#imports';
import { levelAttribute } from '../app/levels/levels.ts';
import MagiciansApp from '../app/shell/MagiciansApp.vue';
import MagiciansTooltip from '../app/tooltip/MagiciansTooltip.vue';

/**
 * Every story sits in `MagiciansApp`, as every app's page does, so its toasts work as they do in an
 * app. The page's one tooltip shows each `title`, as in every app. A story that mounts its own, such
 * as the dashboard frame's, sets `ownTooltip`, so the page never has two. Nuxt resolves a component
 * only in a compiled template, so this runtime template names the two it uses. The toolbar's color
 * mode is the preference of `@nuxtjs/color-mode`, which every app uses. A story that sets the page's
 * level, as the level bar does, takes it away as it closes, so the next story starts with none.
 */
const preview: Preview = {
  globalTypes: {
    colorMode: {
      description: 'Sets whether the stories are light, dark or as the system is',
      toolbar: {
        title: 'Color mode',
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Light', icon: 'sun' },
          { value: 'dark', title: 'Dark', icon: 'moon' },
          { value: 'system', title: 'System', icon: 'browser' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { colorMode: 'system' },
  decorators: [
    (_, { globals, parameters }) => ({
      components: { MagiciansApp, MagiciansTooltip },
      setup() {
        const colorMode = useColorMode();
        // Storybook changes the globals in place, so the open story follows the toolbar.
        watch(
          () => globals.colorMode,
          (chosen) => (colorMode.preference = chosen),
          { immediate: true },
        );
        onUnmounted(() => document.documentElement.removeAttribute(levelAttribute));
        return { tooltip: parameters.ownTooltip !== true };
      },
      template: '<MagiciansApp><story /><MagiciansTooltip v-if="tooltip" /></MagiciansApp>',
    }),
  ],
};

export default preview;
