import { fileURLToPath } from 'node:url';
import type { StorybookConfig } from '@storybook-vue/nuxt';
import type { CoreConfig } from 'storybook/internal/types';

/** This package's dependencies that import CommonJS packages. */
const COMMONJS_IMPORTERS = ['@jsonforms/core', '@jsonforms/vue', '@unovis/ts', '@unovis/vue'];

/**
 * Storybook's own settings. The framework's type for them keeps only its `builder`, so Storybook's
 * own type gives the others.
 */
const core: NonNullable<StorybookConfig['core']> & Omit<CoreConfig, 'builder'> = {
  disableTelemetry: true,
};

const config: StorybookConfig = {
  stories: ['../app/**/*.stories.ts'],
  // Its Code panel shows the code of each example.
  addons: ['@storybook/addon-docs'],
  framework: { name: '@storybook-vue/nuxt', options: {} },
  // The color-mode head script runs before the framework's preview starts Nuxt's plugins.
  previewAnnotations: (entries = []) => [
    fileURLToPath(new URL('color-mode.ts', import.meta.url)),
    ...entries,
  ],
  // The framework turns off Vite's discovery of dependencies, so Vite pre-bundles only what it
  // names. JSON Forms and Unovis import CommonJS packages, such as ajv and striptags, that a
  // browser cannot import until Vite bundles them, as it does in each app.
  // The framework builds Nuxt for production, which puts Vue in production mode too. `storybook
  // dev` gives Vue development mode back, so Vue shows its warnings and takes a changed file.
  viteFinal: (vite, { configType }) => ({
    ...vite,
    define: {
      ...vite.define,
      'process.env.NODE_ENV': JSON.stringify(
        configType === 'DEVELOPMENT' ? 'development' : 'production',
      ),
    },
    optimizeDeps: {
      ...vite.optimizeDeps,
      include: [...(vite.optimizeDeps?.include ?? []), ...COMMONJS_IMPORTERS],
    },
  }),
  core,
  // Docgen reads the components from a program of their own, which fits in CI's heap.
  typescript: { docgenTsconfig: '../tsconfig.docgen.json' },
};

export default config;
