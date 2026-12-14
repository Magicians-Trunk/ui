import { mediaQueryList } from '@magicians/config/vitest/media-query';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MagiciansTip from '../app/components/MagiciansTip.vue';
import MagiciansTypewriter from '../app/components/MagiciansTypewriter.vue';

/** Answers `prefers-reduced-motion` as a person's settings would. */
const reducedMotion = (reduce: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => mediaQueryList(query, reduce));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('MagiciansTypewriter', () => {
  it('types its text out, keeping the rest in place, then says it is done', async () => {
    reducedMotion(false);
    vi.useFakeTimers();
    const typewriter = mount(MagiciansTypewriter, { props: { text: 'Hello', speed: 10 } });
    const [typed, rest] = typewriter.findAll('span');
    expect(typed?.text()).toBe('');
    expect(rest?.text()).toBe('Hello');
    await vi.advanceTimersByTimeAsync(20);
    expect(typewriter.findAll('span')[0]?.text()).toBe('He');
    await vi.advanceTimersByTimeAsync(30);
    expect(typewriter.findAll('span')[0]?.text()).toBe('Hello');
    expect(typewriter.emitted('done')).toHaveLength(1);
    expect(typewriter.find('p').attributes('aria-label')).toBe('Hello');
    typewriter.unmount();
  });

  it('shows the rest at once when made instant, and only once', async () => {
    reducedMotion(false);
    vi.useFakeTimers();
    const typewriter = mount(MagiciansTypewriter, { props: { text: 'Hello' } });
    await typewriter.setProps({ instant: true });
    await typewriter.setProps({ instant: false });
    await typewriter.setProps({ instant: true });
    expect(typewriter.findAll('span')[0]?.text()).toBe('Hello');
    expect(typewriter.emitted('done')).toHaveLength(1);
    typewriter.unmount();
  });

  it('starts with everything shown once the reader asked for it all', async () => {
    reducedMotion(false);
    const typewriter = mount(MagiciansTypewriter, { props: { text: 'Hello', instant: true } });
    await typewriter.vm.$nextTick();
    expect(typewriter.findAll('span')[0]?.text()).toBe('Hello');
    typewriter.unmount();
  });

  it('does not move for a person who asks for less motion', async () => {
    reducedMotion(true);
    const typewriter = mount(MagiciansTypewriter, { props: { text: 'Hello' } });
    await typewriter.vm.$nextTick();
    expect(typewriter.findAll('span')[0]?.text()).toBe('Hello');
    expect(typewriter.emitted('done')).toHaveLength(1);
    typewriter.unmount();
  });
});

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
