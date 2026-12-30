import { fileURLToPath } from 'node:url';
import { createVitestConfig, nuxtTestProject, testSetup } from '@magicians/config/vitest';

export default createVitestConfig({
  test: {
    projects: [
      {
        // The desktop apps' main-process pieces, which run in Node, not in a page.
        extends: true,
        test: {
          name: 'desktop',
          environment: 'node',
          include: ['desktop/**/*.test.ts'],
          exclude: ['test/**'],
        },
      },
      await nuxtTestProject({
        test: {
          name: 'nuxt',
          include: ['app/**/*.test.ts', 'test/**/*.test.ts'],
          setupFiles: [...testSetup, 'test/started.ts'],
          environment: 'nuxt',
          environmentOptions: {
            nuxt: { rootDir: fileURLToPath(new URL('./.playground', import.meta.url)) },
          },
        },
      }),
    ],
    coverage: {
      include: [
        'app/**/*.{ts,vue}',
        'desktop/**/*.ts',
        'nitro-dev-worker.ts',
        'node-forms-module.ts',
      ],
      exclude: [
        '**/*.test.ts',
        '**/*.stories.ts',
        // Theme config only.
        'app/app.config.ts',
      ],
    },
  },
});
