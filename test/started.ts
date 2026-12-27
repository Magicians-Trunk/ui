/**
 * A file's tests begin once the app is ready and has mounted something. The first mount, many
 * times slower than any after it, would otherwise count against the first test's time.
 */
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { beforeEach } from 'vitest';
import { defineComponent, h } from 'vue';
import { onNuxtReady } from '#imports';
import { givePageFonts } from './page-fonts.ts';

let ready: Promise<void> | undefined;

async function started() {
  await new Promise<void>((resolve) => onNuxtReady(resolve));
  const first = await mountSuspended(defineComponent({ render: () => h('div') }));
  first.unmount();
}

// The app starts after a setup file's `beforeAll`, so the first test is what waits for it. A file
// of plain functions runs in Node, by its `@vitest-environment` comment, and has no app to wait for.
if (typeof window !== 'undefined') {
  givePageFonts();
  beforeEach(async () => {
    await (ready ??= started());
  });
}
