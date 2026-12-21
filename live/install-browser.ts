/**
 * Installs the headless Chromium that the live check draws in, in the folder that its config reads
 * (`vitest.live.config.ts`): `vp run live:browser`.
 */
import { execFileSync } from 'node:child_process';
import { BROWSERS } from '../vitest.live.config.ts';

execFileSync('playwright', ['install', '--only-shell', 'chromium'], {
  stdio: 'inherit',
  env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: BROWSERS },
});
