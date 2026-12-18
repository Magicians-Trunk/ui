import { fileURLToPath } from 'node:url';
import { devWorkerOnPort } from './nitro-dev-worker.ts';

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
  modules: ['@nuxt/ui'],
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
  css: [fileURLToPath(new URL('./app/theme/main.css', import.meta.url))],
  // Under test, Nuxt UI leaves out its fonts module, whose font providers ask the internet for their
  // lists when Nuxt loads. A test uses no network (Testing Standards). The built apps keep it.
  $test: { ui: { fonts: false } },
});
