import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import MagiciansToolButton from './MagiciansToolButton.vue';
import MagiciansToolToggle from './MagiciansToolToggle.vue';
import { TOOL_ICON } from './tool-look.ts';
import { ICON_DISABLED_LOOK } from '../theme/disabled-look.ts';

const REASON = 'Open a document first';
/** The greyed-out look of a control that the person can't use now, class by class. */
const GREYED = ICON_DISABLED_LOOK.split(' ');

describe('MagiciansToolButton', () => {
  const props = {
    icon: 'i-lucide-trash-2',
    label: 'Move to Trash',
    says: 'Moves the document to the Trash',
  };

  it('is an icon with a name and a tooltip, smaller than the symbol of a tab, and clicks', async () => {
    const button = await mountSuspended(MagiciansToolButton, { props });
    expect(button.attributes()).toMatchObject({
      'aria-label': 'Move to Trash',
      title: 'Moves the document to the Trash',
      type: 'button',
    });
    expect(button.attributes()).not.toHaveProperty('aria-disabled');
    expect(button.attributes()).not.toHaveProperty('aria-description');
    expect(button.classes()).toContain('not-aria-disabled:hover:bg-accented');
    expect(button.find('.iconify').classes()).toEqual(expect.arrayContaining(TOOL_ICON.split(' ')));
    await button.trigger('click');
    expect(button.emitted('click')).toHaveLength(1);
  });

  it('with a reason, stays in the Tab order, greys its icon, says why, and does nothing', async () => {
    const button = await mountSuspended(MagiciansToolButton, {
      props: { ...props, reason: REASON },
    });
    expect(button.attributes()).toMatchObject({
      'aria-label': 'Move to Trash',
      'aria-disabled': 'true',
      'aria-description': REASON,
      title: REASON,
    });
    expect(button.attributes()).not.toHaveProperty('disabled');
    expect(button.classes()).toEqual(expect.arrayContaining(GREYED));
    await button.trigger('click');
    expect(button.emitted('click')).toBeUndefined();
  });
});

describe('MagiciansToolToggle', () => {
  const off = { icon: 'i-lucide-map', label: 'Minimap', says: 'Shows the Minimap', on: false };
  const on = { ...off, says: 'Hides the Minimap', on: true };

  it('keeps its name while its state and its tooltip change, and clicks', async () => {
    const toggle = await mountSuspended(MagiciansToolToggle, { props: off });
    expect(toggle.attributes()).toMatchObject({
      'aria-label': 'Minimap',
      'aria-pressed': 'false',
      title: 'Shows the Minimap',
      type: 'button',
    });
    expect(toggle.classes()).toEqual(expect.arrayContaining(['text-muted', ...GREYED]));
    await toggle.trigger('click');
    expect(toggle.emitted('click')).toHaveLength(1);
    await toggle.setProps(on);
    expect(toggle.attributes()).toMatchObject({
      'aria-label': 'Minimap',
      'aria-pressed': 'true',
      title: 'Hides the Minimap',
    });
    expect(toggle.classes()).toEqual(expect.arrayContaining(['bg-primary', 'text-inverted']));
    expect(toggle.classes()).toContain('not-aria-disabled:hover:bg-primary/75');
  });

  it.each([
    ['off', off],
    ['on', on],
  ])('with a reason while %s, says why, and does nothing', async (_state, props) => {
    const toggle = await mountSuspended(MagiciansToolToggle, {
      props: { ...props, reason: REASON },
    });
    expect(toggle.attributes()).toMatchObject({
      'aria-disabled': 'true',
      'aria-description': REASON,
      'aria-pressed': String(props.on),
      title: REASON,
    });
    expect(toggle.attributes()).not.toHaveProperty('disabled');
    await toggle.trigger('click');
    expect(toggle.emitted('click')).toBeUndefined();
  });

  it('keeps the look of an enabled one that is on while it has a reason', async () => {
    const toggle = await mountSuspended(MagiciansToolToggle, { props: on });
    const enabled = toggle.classes();
    await toggle.setProps({ reason: REASON });
    expect(toggle.classes()).toEqual(enabled);
    // Nothing that it draws while disabled greys it out or dims it.
    const disabled = enabled.filter((each) => each.startsWith('aria-disabled:'));
    expect(disabled).toEqual([
      'aria-disabled:cursor-not-allowed',
      'aria-disabled:[--disabled-opacity:1]',
    ]);
  });
});
