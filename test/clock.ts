import { flushPromises } from '@vue/test-utils';
import { vi } from 'vitest';

/**
 * Runs the faked clock on, by a delay that the code itself names, or by none. The page then shows
 * what those timers changed.
 */
export async function pass(ms = 0) {
  await vi.advanceTimersByTimeAsync(ms);
  await flushPromises();
}
