import { join } from 'node:path';
import { createLiveConfig } from '@magicians/config/vitest/live-checks';

/** The folder of the live check's browser, in `.scratch/`, where `install-browser.ts` puts it. */
export const BROWSERS = join(import.meta.dirname, '.scratch/playwright-browsers');

/**
 * The package's live check, which opens the built Storybook in a real browser. No test run reads
 * it, and CI runs none. `vp run live:check` runs it.
 */
export default createLiveConfig({
  test: {
    name: 'ui',
    include: ['live/*.live.ts'],
    // For this check's own process: a run of several live checks has one that reads another folder.
    env: { PLAYWRIGHT_BROWSERS_PATH: BROWSERS },
  },
});
