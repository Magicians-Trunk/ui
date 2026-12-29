/** The border round a group that a press would change: its look, and its rest before it shows. */
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { effectScope } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import MagiciansPanelLight from './MagiciansPanelLight.vue';
import { LIGHT_LINGERS, LIGHT_RESTS, usePanelLight } from './usePanelLight.ts';

describe('MagiciansPanelLight', () => {
  it('is a border in the primary colour at 80% that takes no click and says nothing', async () => {
    const light = await mountSuspended(MagiciansPanelLight, { props: { shown: true } });
    expect(light.element.style).toMatchObject({
      borderColor: 'var(--ui-primary)',
      borderStyle: 'solid',
      opacity: '0.8',
    });
    expect(light.classes()).toEqual(
      expect.arrayContaining(['border-[0.125rem]', 'pointer-events-none']),
    );
    expect(light.attributes('aria-hidden')).toBe('true');
    expect(light.text()).toBe('');
  });

  it('stays on the page while it is dark, and fades out slower than in', async () => {
    const light = await mountSuspended(MagiciansPanelLight, { props: { shown: false } });
    const fade = () =>
      Number(
        light
          .classes()
          .find((each) => each.startsWith('duration-'))!
          .slice(9),
      );
    expect(light.element.style.opacity).toBe('0');
    const out = fade();
    await light.setProps({ shown: true });
    expect(fade()).toBeLessThan(out);
  });

  it('has no fade with Reduce Motion on', async () => {
    const light = await mountSuspended(MagiciansPanelLight, { props: { shown: true } });
    expect(light.classes()).toContain('motion-reduce:transition-none');
  });

  it('takes a colour, a pattern and an opacity', async () => {
    const props = { shown: true, colour: '#336699', pattern: 'dashed', opacity: 40 } as const;
    const light = await mountSuspended(MagiciansPanelLight, { props });
    expect(light.element.style).toMatchObject({ borderStyle: 'dashed', opacity: '0.4' });
    expect(light.element.style.borderColor).toBe('#336699');
  });
});

/** The light, in a scope of its own that a test can end. */
function lights() {
  const scope = effectScope();
  return { scope, ...scope.run(usePanelLight)! };
}

describe('usePanelLight', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  it('lights a group once the pointer has rested on a row', () => {
    const { lit, point } = lights();
    point('one');
    vi.advanceTimersByTime(LIGHT_RESTS - 1);
    expect(lit.value).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(lit.value).toBe('one');
  });

  it('flashes nothing for a pointer that passes over the rows', () => {
    const { lit, point } = lights();
    for (const place of ['one', undefined, 'one', undefined]) {
      point(place);
      vi.advanceTimersByTime(LIGHT_RESTS - 1);
      expect(lit.value).toBeUndefined();
    }
    vi.runAllTimers();
    expect(lit.value).toBeUndefined();
  });

  it('stays lit from one row to the next, also over a gap between them', () => {
    const { lit, point } = lights();
    point('one');
    vi.advanceTimersByTime(LIGHT_RESTS);
    point(undefined);
    vi.advanceTimersByTime(LIGHT_LINGERS - 1);
    point('one');
    vi.runAllTimers();
    expect(lit.value).toBe('one');
    point('two');
    expect(lit.value).toBe('two');
  });

  it('goes dark once the pointer has left the rows', () => {
    const { lit, point } = lights();
    point('one');
    vi.advanceTimersByTime(LIGHT_RESTS);
    point(undefined);
    vi.advanceTimersByTime(LIGHT_LINGERS);
    expect(lit.value).toBeUndefined();
  });

  it('lights nothing once what draws it has gone', () => {
    const { lit, point, scope } = lights();
    point('one');
    scope.stop();
    vi.runAllTimers();
    expect(lit.value).toBeUndefined();
  });
});
