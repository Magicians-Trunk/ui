import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import MagiciansAiToggle from '../app/components/MagiciansAiToggle.vue';
import type { AiToggleState } from '../app/types/ai-toggle.ts';

async function mount(props: {
  state: AiToggleState;
  unavailable?: string;
  note?: string;
  hidden?: boolean;
}) {
  return mountSuspended(MagiciansAiToggle, { props });
}

/** The switch: the system's own tick box, read out as a switch. */
const switchOf = (toggle: Awaited<ReturnType<typeof mount>>) =>
  toggle.find<HTMLInputElement>('input[type=checkbox][role="switch"]');

/** Flips the switch as a click or the space bar does, and lets it tell of the flip. */
async function flip(control: ReturnType<typeof switchOf>) {
  await control.setValue(!control.element.checked);
  await flushPromises();
}

describe('MagiciansAiToggle', () => {
  it('shows a green light and a switch that is on, and turns AI off', async () => {
    const toggle = await mount({ state: 'on' });
    const light = toggle.find('[data-ai-light]');
    expect(light.attributes('aria-label')).toBe('AI is on');
    expect(light.classes()).toContain('bg-green-500');
    const control = switchOf(toggle);
    expect(control.element.checked).toBe(true);
    expect(control.attributes('aria-label')).toBe('AI is on');
    expect(control.attributes('aria-disabled')).toBeUndefined();
    await flip(control);
    expect(toggle.emitted('turn-off')).toHaveLength(1);
    expect(toggle.emitted('turn-on')).toBeUndefined();
    // It shows where AI is, not the flip, until AI's state changes.
    expect(control.element.checked).toBe(true);
    await toggle.setProps({ state: 'turning-off' });
    expect(control.element.checked).toBe(false);
  });

  it('shows a red light and a switch that is off, and turns AI on', async () => {
    const toggle = await mount({ state: 'off' });
    expect(toggle.find('[data-ai-light]').classes()).toContain('bg-red-500');
    const control = switchOf(toggle);
    expect(control.element.checked).toBe(false);
    expect(control.attributes('aria-label')).toBe('AI is off');
    await flip(control);
    expect(toggle.emitted('turn-on')).toHaveLength(1);
    expect(toggle.emitted('turn-off')).toBeUndefined();
  });

  it('carries the AI emoji, faded, inside the light', async () => {
    const toggle = await mount({ state: 'on' });
    const emoji = toggle.find('[data-ai-light] [aria-hidden="true"]');
    expect(emoji.text()).toBe('✨');
    expect(emoji.classes()).toContain('opacity-40');
  });

  it.each([
    ['turning-off', 'AI is turning off', false],
    ['turning-on', 'AI is turning on', true],
    ['loading', 'Checking whether AI is on', false],
  ] as const)(
    'shows a yellow light while %s, and takes no flips, though the keyboard reaches it',
    async (state, says, checked) => {
      const toggle = await mount({ state });
      const light = toggle.find('[data-ai-light]');
      expect(light.classes()).toContain('bg-yellow-400');
      expect(light.attributes('aria-label')).toBe(says);
      const control = switchOf(toggle);
      expect(control.element.checked).toBe(checked);
      expect(control.attributes('aria-disabled')).toBe('true');
      await flip(control);
      expect(toggle.emitted('turn-off')).toBeUndefined();
      expect(toggle.emitted('turn-on')).toBeUndefined();
    },
  );

  it('shows a yellow light for a broken Ai@Home, saying why, and still turns it off', async () => {
    const note = 'Ai@Home is broken: its page in the Launcher says why.';
    const toggle = await mount({ state: 'broken', note });
    const light = toggle.find('[data-ai-light]');
    expect(light.classes()).toContain('bg-yellow-400');
    expect(light.attributes('aria-label')).toBe('AI is broken');
    const control = switchOf(toggle);
    expect(control.element.checked).toBe(true);
    expect(control.attributes('aria-disabled')).toBeUndefined();
    expect(control.attributes('aria-label')).toBe(`AI is broken. ${note}`);
    await flip(control);
    expect(toggle.emitted('turn-off')).toHaveLength(1);
  });

  it('says why the last flip did not work, and takes the next one', async () => {
    const note = 'Ai@Home did not turn on.';
    const toggle = await mount({ state: 'off', note });
    expect(toggle.find('[data-ai-light]').classes()).toContain('bg-red-500');
    const control = switchOf(toggle);
    expect(control.attributes('aria-disabled')).toBeUndefined();
    expect(control.attributes('title')).toBe(`AI is off. ${note}`);
    await flip(control);
    expect(toggle.emitted('turn-on')).toHaveLength(1);
  });

  it('gives both reasons for a broken Ai@Home someone cannot turn off', async () => {
    const toggle = await mount({
      state: 'broken',
      note: 'Ai@Home is broken.',
      unavailable: 'Only an install admin can turn AI off.',
    });
    const control = switchOf(toggle);
    expect(control.attributes('aria-disabled')).toBe('true');
    expect(control.attributes('aria-label')).toBe(
      'AI is broken. Ai@Home is broken. Only an install admin can turn AI off.',
    );
  });

  it.each([
    ['on', 'bg-green-500', 'Only an install admin can turn AI off.'],
    ['off', 'bg-red-500', 'Only an install admin can turn AI on.'],
  ] as const)(
    'keeps the light of AI %s, and marks the switch unavailable, saying why, for someone who cannot flip it',
    async (state, color, unavailable) => {
      const toggle = await mount({ state, unavailable });
      expect(toggle.find('[data-ai-light]').classes()).toContain(color);
      const control = switchOf(toggle);
      expect(control.attributes('aria-disabled')).toBe('true');
      expect(control.attributes('aria-label')).toBe(`AI is ${state}. ${unavailable}`);
      expect(control.attributes('title')).toBe(`AI is ${state}. ${unavailable}`);
      // The tooltip is the tick box's own, so keyboard focus reaches it, and the light has none.
      expect(toggle.findAll('[title]')).toHaveLength(1);
      await flip(control);
      expect(toggle.emitted('turn-off')).toBeUndefined();
      expect(toggle.emitted('turn-on')).toBeUndefined();
    },
  );

  it('keeps one size and the same text in every state', async () => {
    const shapes = new Set<string>();
    for (const state of ['on', 'off', 'turning-off', 'turning-on', 'broken', 'loading'] as const) {
      const toggle = await mount({ state });
      const light = toggle.find('[data-ai-light]');
      shapes.add(
        [light.classes().filter((name) => name.startsWith('size-')), toggle.text()].join('|'),
      );
    }
    expect([...shapes]).toEqual(['size-6|✨']);
  });

  it('shows while it loads, with the switch disabled, saying why', async () => {
    const unavailable = 'The Launcher has not been read yet.';
    const toggle = await mount({ state: 'loading', unavailable });
    expect(toggle.find('[data-ai-light]').classes()).toContain('bg-yellow-400');
    const control = switchOf(toggle);
    expect(control.attributes('aria-disabled')).toBe('true');
    expect(control.attributes('aria-label')).toBe(`Checking whether AI is on. ${unavailable}`);
  });

  it('shows nothing while the person chose to hide it, even with AI on', async () => {
    const toggle = await mount({ state: 'on', hidden: true });
    expect(toggle.find('[data-ai-light]').exists()).toBe(false);
    expect(switchOf(toggle).exists()).toBe(false);
  });
});
