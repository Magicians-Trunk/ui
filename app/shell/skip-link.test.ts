import { compile } from 'tailwindcss';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import MagiciansSkipLink from './MagiciansSkipLink.vue';
import { mountInApp } from '../../test/in-app.ts';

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

  it('starts past the window buttons of macOS, which stand over the corner of the page', async () => {
    const wrapper = await mountInApp(MagiciansSkipLink, {
      props: { label: 'Skip', target: () => {} },
    });
    const onFocus = [...shown().classList]
      .filter((name) => name.startsWith('focus:'))
      .map((name) => name.replace('focus:', ''));
    const tailwind = await compile('@theme { --spacing: 0.25rem; } @tailwind utilities;');
    const sheet = document.createElement('style');
    sheet.textContent = tailwind.build(onFocus);
    const focused = document.createElement('a');
    focused.className = onFocus.join(' ');
    document.body.append(sheet, focused);
    onTestFinished(() => {
      sheet.remove();
      focused.remove();
    });
    const startsAt = (lights: string) => {
      focused.style.setProperty('--window-lights', lights);
      return getComputedStyle(focused).left;
    };
    expect([startsAt('0px'), startsAt('72px')]).toEqual(['calc(0px + 8px)', 'calc(72px + 8px)']);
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
