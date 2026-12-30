import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import { h, ref } from 'vue';
import MagiciansListRow from './MagiciansListRow.vue';
import { TOGGLE_ON } from '../toolbar/tool-look.ts';

const RING = ['ring-1', 'ring-primary', 'ring-inset'];

describe('a row of a list', () => {
  it('says what a click does, and tells of the click', async () => {
    const row = await mountSuspended(MagiciansListRow, {
      props: { says: 'Shows the commit' },
      attrs: { 'data-commit': 'abc' },
      slots: { default: () => 'Add the guide' },
    });
    const button = row.get('button');
    expect(button.text()).toBe('Add the guide');
    expect(button.attributes()).toMatchObject({ title: 'Shows the commit', 'data-commit': 'abc' });
    expect(button.attributes()).not.toHaveProperty('aria-current');
    expect(button.attributes()).not.toHaveProperty('aria-pressed');
    expect(button.classes()).not.toContain('ring-primary');
    expect(button.classes()).toContain('focus-visible:-outline-offset-2');
    await button.trigger('click');
    expect(row.emitted('click')).toHaveLength(1);
    row.unmount();
  });

  it('marks the current row, and a toggle that is on', async () => {
    const row = await mountSuspended(MagiciansListRow, {
      props: { says: 'Shows it', current: true, size: 'md' },
    });
    expect(row.get('button').attributes('aria-current')).toBe('true');
    expect(row.get('button').classes()).toEqual(expect.arrayContaining(RING));
    await row.setProps({ current: false, pressed: true });
    expect(row.get('button').attributes('aria-pressed')).toBe('true');
    expect(row.get('button').classes()).toEqual(expect.arrayContaining(TOGGLE_ON.split(' ')));
    await row.setProps({ pressed: false });
    expect(row.get('button').attributes('aria-pressed')).toBe('false');
    expect(row.get('button').classes()).not.toContain('bg-primary');
    row.unmount();
  });

  it('says why it can not be chosen, and then a click does nothing', async () => {
    const row = await mountSuspended(MagiciansListRow, {
      props: { says: 'Shows it', reason: 'Another commit loads now' },
    });
    expect(row.get('button').attributes()).toMatchObject({
      title: 'Another commit loads now',
      'aria-description': 'Another commit loads now',
      'aria-disabled': 'true',
    });
    await row.get('button').trigger('click');
    expect(row.emitted('click')).toBeUndefined();
    row.unmount();
  });

  it('takes the focus', async () => {
    const held = ref<InstanceType<typeof MagiciansListRow>>();
    const row = await mountSuspended(
      { render: () => h(MagiciansListRow, { ref: held, says: 'Shows it' }) },
      { attachTo: document.body },
    );
    held.value!.focus();
    expect(document.activeElement).toBe(row.get('button').element);
    row.unmount();
  });
});
