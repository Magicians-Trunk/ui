import { describe, expect, it, vi } from 'vitest';
import MagiciansSkipLink from '../app/components/MagiciansSkipLink.vue';
import { mountInApp } from './in-app.ts';

const shown = () => document.body.querySelector('a')!;

describe('MagiciansSkipLink', () => {
  it('is out of sight until it has the focus', async () => {
    const wrapper = await mountInApp(MagiciansSkipLink, {
      props: { label: 'Skip to the editor', target: () => {} },
    });
    const link = shown();
    expect(link.textContent).toBe('Skip to the editor');
    expect(link.classList).toContain('sr-only');
    expect(link.classList).toContain('focus:not-sr-only');
    expect(link.hasAttribute('data-skip-link')).toBe(true);
    wrapper.unmount();
  });

  it('calls its target when activated, and goes nowhere itself', async () => {
    const target = vi.fn<() => void>();
    const wrapper = await mountInApp(MagiciansSkipLink, { props: { label: 'Skip', target } });
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    shown().dispatchEvent(click);
    expect(target).toHaveBeenCalledOnce();
    expect(click.defaultPrevented).toBe(true);
    wrapper.unmount();
  });
});
