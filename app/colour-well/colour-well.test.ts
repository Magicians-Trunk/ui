import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansColourWell from './MagiciansColourWell.vue';
import { WELL_GREY } from './well-look.ts';

/** A press on the well, and whether it opens the picker. */
function press(well: Element) {
  const click = new MouseEvent('click', { bubbles: true, cancelable: true });
  well.dispatchEvent(click);
  return !click.defaultPrevented;
}

describe('a colour well', () => {
  it('shows its colour, and tells of one that the person settles on', async () => {
    const well = await mountSuspended(MagiciansColourWell, {
      props: { label: 'Colour of Draft', says: 'Chooses the colour', colour: '#ff0000' },
    });
    const input = well.get<HTMLInputElement>('input');
    expect(input.element.value).toBe('#ff0000');
    expect(input.attributes()).toMatchObject({
      'aria-label': 'Colour of Draft',
      title: 'Chooses the colour',
      type: 'color',
    });
    expect(input.classes()).not.toContain(WELL_GREY);
    expect(press(input.element)).toBe(true);
    input.element.value = '#00ff00';
    await input.trigger('change');
    expect(well.emitted('change')).toEqual([['#00ff00']]);
    well.unmount();
  });

  it('shows grey with no colour', async () => {
    const well = await mountSuspended(MagiciansColourWell, {
      props: { label: 'Colour', says: 'Chooses it' },
    });
    expect(well.get('input').classes()).toContain(WELL_GREY);
    well.unmount();
  });

  it('says why its colour can not change, and keeps the colour', async () => {
    const well = await mountSuspended(MagiciansColourWell, {
      props: {
        label: 'Colour',
        says: 'Chooses it',
        colour: '#ff0000',
        reason: 'The border is off',
      },
    });
    const input = well.get<HTMLInputElement>('input');
    expect(input.attributes()).toMatchObject({
      title: 'The border is off',
      'aria-description': 'The border is off',
      'aria-disabled': 'true',
    });
    expect(press(input.element)).toBe(false);
    input.element.value = '#00ff00';
    await input.trigger('change');
    expect(well.emitted('change')).toBeUndefined();
    well.unmount();
  });
});
