import { script } from '#build/color-mode-options.mjs';

/**
 * Runs @nuxtjs/color-mode's head script, as the page head of every app does. The script reads the
 * person's preference before Nuxt starts, and its client plugin needs that result. Nitro puts the
 * script in each page it serves, but Storybook serves its own preview page, so this runs it there.
 * `main.ts` loads this file before the framework's preview, which runs the plugin.
 */
const element = document.createElement('script');
element.textContent = script;
document.head.prepend(element);
