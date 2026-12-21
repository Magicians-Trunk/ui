import { join } from 'node:path';
import { testSetup } from '@magicians/config/vitest';
import { defineConfig } from 'vite-plus/test/config';

/** The folder of the live check's browser, in `.scratch/`, where `install-browser.ts` puts it. */
export const BROWSERS = join(import.meta.dirname, '.scratch/playwright-browsers');

// Playwright reads its browsers' folder once, as it first loads.
process.env.PLAYWRIGHT_BROWSERS_PATH = BROWSERS;

/**
 * The package's live check, which opens the built Storybook in a real browser. No test run reads
 * it, and CI runs none. `vp run live:check` runs it.
 */
export default defineConfig({
  test: {
    name: 'ui',
    include: ['live/*.live.ts'],
    setupFiles: testSetup,
    testTimeout: 30_000,
  },
});
