import { mediaQueryList } from '@magicians/config/vitest/media-query';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MagiciansTypewriter from './MagiciansTypewriter.vue';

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

  it('shows a text that changes after the typing ends in full, and is done once', async () => {
    reducedMotion(false);
    vi.useFakeTimers();
    const typewriter = mount(MagiciansTypewriter, { props: { text: 'Hello', speed: 10 } });
    await vi.advanceTimersByTimeAsync(50);
    await typewriter.setProps({ text: 'Hello, and welcome' });
    expect(typewriter.findAll('span').map((part) => part.text())).toEqual([
      'Hello, and welcome',
      '',
    ]);
    expect(typewriter.emitted('done')).toHaveLength(1);
    typewriter.unmount();
  });

  it('types on to the end of a text that changes while it types', async () => {
    reducedMotion(false);
    vi.useFakeTimers();
    const typewriter = mount(MagiciansTypewriter, { props: { text: 'Hello', speed: 10 } });
    await vi.advanceTimersByTimeAsync(20);
    await typewriter.setProps({ text: 'Hello you' });
    expect(typewriter.findAll('span')[0]?.text()).toBe('He');
    await vi.advanceTimersByTimeAsync(70);
    expect(typewriter.findAll('span')[0]?.text()).toBe('Hello you');
    expect(typewriter.emitted('done')).toHaveLength(1);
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
