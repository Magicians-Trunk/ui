/** Whether the person of a test asks their computer for less motion. */
import { mediaQueryList } from '@magicians/config/vitest/media-query';
import { vi } from 'vitest';

/** Answers `prefers-reduced-motion` as the person's settings would, and no other query with yes. */
export const askLessMotion = (less: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) =>
    mediaQueryList(query, less && query.includes('prefers-reduced-motion: reduce')),
  );
