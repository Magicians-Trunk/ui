import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UIcon } from '#components';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('an icon that the app did not bundle', () => {
  it("comes from the app's own server, and never from the public Iconify API", async () => {
    vi.useFakeTimers();
    const asked: string[] = [];
    vi.stubGlobal('fetch', (input: string | URL | Request) => {
      asked.push(input instanceof Request ? input.url : String(input));
      return Promise.resolve(new Response(null, { status: 404 }));
    });
    // Only this test names the icon, and the scan leaves tests out, so no bundle holds it.
    const icon = await mountSuspended(UIcon, { props: { name: 'i-lucide-sailboat' } });
    // Each resource that the Iconify loader would try in turn, however long it waits on each.
    await vi.runAllTimersAsync();
    expect(asked.some((url) => url.startsWith('/api/_nuxt_icon/lucide.json'))).toBe(true);
    expect(asked.filter((url) => new URL(url, 'http://localhost').host !== 'localhost')).toEqual(
      [],
    );
    icon.unmount();
  });
});
