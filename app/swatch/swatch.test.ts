import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansSwatch from '../app/components/MagiciansSwatch.vue';

describe('MagiciansSwatch', () => {
  it('is a dot of its colour with a ring, hidden from a screen reader and saying nothing', async () => {
    const swatch = await mountSuspended(MagiciansSwatch, { props: { colour: '#fdb3bb' } });
    const dot = swatch.get<HTMLElement>('[data-swatch]');
    expect(dot.element.style.background).toBe('#fdb3bb');
    expect(dot.attributes('aria-hidden')).toBe('true');
    expect(dot.text()).toBe('');
    expect(dot.classes()).toEqual(expect.arrayContaining(['rounded-full', 'ring-1', 'ring-inset']));
  });
});
