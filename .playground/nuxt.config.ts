import { defineNuxtConfig } from 'nuxt/config';

/** Dev/test host for the layer. Dev-only modules live here, so consumers never inherit them. */
export default defineNuxtConfig({
  extends: ['..'],
  // An app with Nuxt's auto-imports off, so the layer and its tests work with none.
  components: false,
  imports: { autoImport: false },
  modules: ['@nuxt/test-utils/module'],
  // The windowing measures the window as it starts, as the desktop apps that use it render only in one.
  routeRules: { '/windowing': { ssr: false } },
  // The layer's tests, its Vite+ and Vitest configs and its Storybook sit outside the playground,
  // so Nuxt's projects would skip them. The configs run in Node. The tests run in Nuxt's
  // environment, and Storybook's preview and stories in the browser.
  typescript: {
    tsConfig: {
      include: ['../../test/**/*', '../../.storybook/preview.ts', '../../.storybook/color-mode.ts'],
    },
    nodeTsConfig: {
      include: [
        '../../vite.config.ts',
        '../../vitest.config.ts',
        '../../vitest.live.config.ts',
        '../../live/**/*',
        '../../.storybook/main.ts',
      ],
    },
  },
});
