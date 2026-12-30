import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansFold from './MagiciansFold.vue';

describe('a fold', () => {
  it('starts closed, and tells as it opens', async () => {
    const fold = await mountSuspended(MagiciansFold, {
      props: { label: 'Show the output', says: 'Shows the output' },
      slots: { default: () => 'Wrote 3 files' },
    });
    const line = fold.get('summary');
    expect([line.text(), line.attributes('title')]).toEqual([
      'Show the output',
      'Shows the output',
    ]);
    const { element } = fold.get<HTMLDetailsElement>('details');
    expect(element.open).toBe(false);
    expect(fold.html()).not.toContain('rotate-90');
    element.open = true;
    await fold.get('details').trigger('toggle');
    expect(fold.emitted('update:open')).toContainEqual([true]);
    expect(fold.html()).toContain('rotate-90');
    fold.unmount();
  });

  it('starts open where the page says so, with a line of its own', async () => {
    const fold = await mountSuspended(MagiciansFold, {
      props: { open: true, says: 'Shows the rules', size: 'xs' },
      slots: { label: () => 'Rules' },
    });
    expect(fold.get<HTMLDetailsElement>('details').element.open).toBe(true);
    expect(fold.get('summary').text()).toBe('Rules');
    expect(fold.get('summary').classes()).toContain('text-xs');
    fold.unmount();
  });
});
