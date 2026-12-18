import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansNativeRadios from '../app/components/MagiciansNativeRadios.vue';

describe("the system's own radios", () => {
  const items = [
    { label: 'One', value: 'one', says: 'Choose one' },
    { label: 'Two', value: 'two', says: 'Choose two', description: 'The second\nof them' },
  ];

  it('names what they choose in a legend, each choice telling of itself on its label', async () => {
    const radios = await mountSuspended(MagiciansNativeRadios, {
      props: { items, legend: 'Number', modelValue: 'one' },
      attrs: { 'data-testid': 'number' },
    });
    expect(radios.element.tagName).toBe('FIELDSET');
    expect(radios.attributes('data-testid')).toBe('number');
    expect(radios.classes()).toContain('flex-wrap');
    expect(radios.find('legend').text()).toBe('Number');
    expect(radios.find('legend').classes()).not.toContain('sr-only');
    const inputs = radios.findAll<HTMLInputElement>('input[type=radio]');
    expect(inputs.map((each) => each.element.checked)).toEqual([true, false]);
    expect(new Set(inputs.map((each) => each.element.name)).size).toBe(1);
    expect(radios.findAll('label > span').map((each) => each.attributes('title'))).toEqual([
      'Choose one',
      'Choose two',
    ]);
    expect(radios.findAll('label')[1]!.text()).toContain('The second\nof them');
    await inputs[1]!.setValue(true);
    expect(radios.emitted('update:modelValue')).toEqual([['two']]);
    await radios.setProps({ modelValue: 'two' });
    expect(inputs.map((each) => each.element.checked)).toEqual([false, true]);
    radios.unmount();
  });

  it('stays in reach while none can be chosen, saying why, and keeps the choice it had', async () => {
    const radios = await mountSuspended(MagiciansNativeRadios, {
      props: { items, legend: 'Number', modelValue: 'one', reason: 'Not now.' },
    });
    const inputs = radios.findAll<HTMLInputElement>('input[type=radio]');
    expect(inputs.map((each) => each.attributes('aria-disabled'))).toEqual(['true', 'true']);
    expect(inputs.map((each) => each.element.disabled)).toEqual([false, false]);
    expect(radios.findAll('label > span').map((each) => each.attributes('title'))).toEqual([
      'Not now.',
      'Not now.',
    ]);
    await inputs[1]!.setValue(true);
    expect(radios.emitted('update:modelValue')).toBeUndefined();
    expect(inputs.map((each) => each.element.checked)).toEqual([true, false]);
    radios.unmount();
  });

  it('keeps the legend for the reader alone, and stands each choice as a card, where asked', async () => {
    const radios = await mountSuspended(MagiciansNativeRadios, {
      props: { items, legend: 'Number', legendHidden: true, cards: true, size: 'xs' },
    });
    expect(radios.find('legend').classes()).toContain('sr-only');
    expect(radios.classes()).toContain('flex-col');
    const [card] = radios.findAll('label');
    expect(card!.classes()).toEqual(expect.arrayContaining(['border-accented', 'text-xs']));
    expect(radios.findAll<HTMLInputElement>('input').some((each) => each.element.checked)).toBe(
      false,
    );
    radios.unmount();
  });

  it('keeps one choice off with its own reason, as its tooltip and description', async () => {
    const radios = await mountSuspended(MagiciansNativeRadios, {
      props: {
        legend: 'Snapshot',
        items: [
          { label: 'new', value: 'new', description: 'Taken today.' },
          { label: 'old', value: 'old', reason: 'Its snapshot.json is damaged.' },
        ],
        cards: true,
      },
    });
    const [fine, damaged] = radios.findAll<HTMLInputElement>('input[type=radio]');
    expect(fine!.element.disabled).toBe(false);
    expect(damaged!.element.disabled).toBe(true);
    expect(damaged!.attributes('aria-description')).toBe('Its snapshot.json is damaged.');
    expect(radios.find('[title="Its snapshot.json is damaged."]').text()).toBe('old');
    radios.unmount();
  });
});
