import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansTip from './MagiciansTip.vue';

/** The button on the page labelled `label`, wherever the modal put it. */
const button = (label: string) =>
  [...document.body.querySelectorAll('button')].find((found) => found.textContent?.includes(label));

describe('MagiciansTip', () => {
  it("closes for good with its default, Don't show this tip again", async () => {
    const tip = await mountSuspended(MagiciansTip, {
      props: { title: 'Your to-do panel', description: 'Onboarding waits here.', open: true },
      slots: { default: () => 'tip-body' },
    });
    expect(document.body.textContent).toContain('tip-body');
    expect(button("Don't show this tip again")?.title).toBe('Closes the tip for good');
    expect(button('Close, and remind me later')?.title).toBe(
      'Closes the tip, which shows again another time',
    );
    button("Don't show this tip again")?.click();
    expect(tip.emitted('dismiss')).toHaveLength(1);
    expect(tip.emitted('update:open')).toEqual([[false]]);
    tip.unmount();
  });

  it('closes and asks to be shown again with the other choice', async () => {
    const tip = await mountSuspended(MagiciansTip, { props: { title: 'Tip', open: true } });
    button('Close, and remind me later')?.click();
    expect(tip.emitted('remind')).toHaveLength(1);
    expect(tip.emitted('dismiss')).toBeUndefined();
    tip.unmount();
  });
});
