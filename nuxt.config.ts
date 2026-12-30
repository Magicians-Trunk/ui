import { defineNuxtConfig } from 'nuxt/config';
import { fileURLToPath } from 'node:url';
import { devWorkerOnPort } from './nitro-dev-worker.ts';
import nodeForms from './node-forms-module.ts';

/**
 * Layer: apps add `extends: ['@magicians/ui']` to get Nuxt UI, the theme and shared components.
 * An app imports each component, composable and util of the layer by its path, as the layer
 * registers none of them for auto-import.
 */
export default defineNuxtConfig({
  compatibilityDate: '2026-10-01',
  components: false,
  // `nuxt dev` serves on localhost, as it does with no host given. Nuxt 4.6.4 reads a host left
  // unset as an empty object, which stops the dev server at once. `--host` and NUXT_HOST,
  // NITRO_HOST and HOST still choose another, as the CLI reads them before this.
  devServer: { host: 'localhost' },
  hooks: { 'nitro:init': devWorkerOnPort },
  modules: ['@nuxt/ui', nodeForms],
  ui: {
    theme: {
      // Nuxt UI's own six, and each presentation level's, set in app.config.
      colors: [
        'primary',
        'secondary',
        'success',
        'info',
        'warning',
        'error',
        'learning',
        'tinkering',
        'working',
        'professional',
      ],
    },
  },
  // Each app bundles the icons that its layers' and its own app folders name. The browser asks the
  // app's own server for any other icon, even where the app renders with no SSR, and never asks
  // Iconify's public API. The server serves the installed sets. The scan takes in stories, so
  // Storybook, which has no server, draws each story's icons. It leaves out tests and fixtures,
  // so an icon that only a test names stays out of the bundle. The first seven globs are
  // @nuxt/icon's own excludes, with node_modules left out at any depth. The module opens every file
  // it matches at once, so an app's own wide glob would open each installed package's files.
  icon: {
    provider: 'server',
    fallbackToApi: 'server-only',
    clientBundle: {
      scan: {
        globInclude: ['app/**/*.{vue,ts}'],
        globExclude: [
          '**/node_modules',
          'dist',
          'build',
          'coverage',
          'test',
          'tests',
          '.*',
          '**/*.test.ts',
          '**/fixtures/**',
        ],
      },
    },
  },
  css: [fileURLToPath(new URL('./app/theme/main.css', import.meta.url))],
  // Under test, Nuxt UI leaves out its fonts module, whose font providers ask the internet for their
  // lists when Nuxt loads. A test uses no network (Testing Standards). The built apps keep it.
  $test: { ui: { fonts: false } },
});
