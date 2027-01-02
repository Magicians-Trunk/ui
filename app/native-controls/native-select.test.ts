import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import MagiciansNativeSelect from './MagiciansNativeSelect.vue';

describe("the system's own select", () => {
  it('lists its choices, named or plain, and shows the one it is given', async () => {
    const select = await mountSuspended(MagiciansNativeSelect, {
      props: { items: [{ label: 'One', value: '1' }, 'two'], modelValue: 'two' },
      attrs: { title: 'Choose one', 'aria-label': 'Number', 'data-testid': 'number' },
    });
    const shown = select.find<HTMLSelectElement>('select');
    expect(shown.attributes()).toMatchObject({
      title: 'Choose one',
      'aria-label': 'Number',
      'data-testid': 'number',
    });
    expect(shown.findAll('option').map((each) => [each.text(), each.element.value])).toEqual([
      ['One', '1'],
      ['two', 'two'],
    ]);
    expect(shown.element.value).toBe('two');
    expect(shown.classes()).toEqual(expect.arrayContaining(['text-sm', 'border-accented']));
    await select.setProps({ modelValue: '1', size: 'xs' });
    expect(shown.element.value).toBe('1');
    expect(shown.classes()).toContain('text-xs');
    select.unmount();
  });

  it('tells of a choice, and stays as it was until it is given that choice', async () => {
    const select = await mountSuspended(MagiciansNativeSelect, {
      props: { items: ['one', 'two'], modelValue: 'one' },
    });
    const shown = select.find<HTMLSelectElement>('select');
    await shown.setValue('two');
    await flushPromises();
    expect(select.emitted('update:modelValue')).toEqual([['two']]);
    expect(shown.element.value).toBe('one');
    await select.setProps({ modelValue: 'two' });
    expect(shown.element.value).toBe('two');
    select.unmount();
  });

  it('shows its placeholder, which cannot be chosen, for a value not among its choices', async () => {
    const select = await mountSuspended(MagiciansNativeSelect, {
      props: { items: ['one'], placeholder: 'Number' },
    });
    const shown = select.find<HTMLSelectElement>('select');
    const [blank] = shown.findAll('option');
    expect([blank!.text(), blank!.element.disabled, blank!.element.hidden]).toEqual([
      'Number',
      true,
      true,
    ]);
    expect(shown.element.value).toBe('');
    await shown.setValue('one');
    await flushPromises();
    expect(select.emitted('update:modelValue')).toEqual([['one']]);
    expect(shown.element.value).toBe('');
    await select.setProps({ modelValue: 'one' });
    expect(shown.findAll('option')).toHaveLength(1);
    expect(shown.element.value).toBe('one');
    select.unmount();
  });

  it('takes numbers as its values, and tells of a choice as a number', async () => {
    const select = await mountSuspended(MagiciansNativeSelect, {
      props: {
        items: [
          { label: 'The last 7 days', value: 7 },
          { label: 'The last 30 days', value: 30 },
        ],
        modelValue: 30,
      },
    });
    const shown = select.find<HTMLSelectElement>('select');
    expect(shown.element.value).toBe('30');
    await shown.setValue('7');
    await flushPromises();
    expect(select.emitted('update:modelValue')).toEqual([[7]]);
    select.unmount();
  });

  it('is no wider than its place, however long a choice is, unless it gets a width', async () => {
    const select = await mountSuspended(MagiciansNativeSelect, {
      props: { items: ['one'], modelValue: 'one' },
      attrs: { class: 'max-w-60' },
    });
    const box = select.find('select').element.parentElement!;
    // A selector with no weight of its own, so that `max-w-60` goes before it.
    expect([...box.classList]).toEqual(
      expect.arrayContaining(['[:where(&)]:max-w-full', '[:where(&)]:min-w-0', 'max-w-60']),
    );
    expect(select.find('select').classes()).toEqual(
      expect.arrayContaining(['w-full', 'min-w-0', 'truncate']),
    );
    select.unmount();
  });

  it('tells of no choice while it is unavailable, and stays as it was', async () => {
    const select = await mountSuspended(MagiciansNativeSelect, {
      props: { items: ['one', 'two'], modelValue: 'one' },
      attrs: { 'aria-disabled': 'true', title: 'Sign in first' },
    });
    const shown = select.find<HTMLSelectElement>('select');
    await shown.setValue('two');
    await flushPromises();
    expect(select.emitted('update:modelValue')).toBeUndefined();
    expect(shown.element.value).toBe('one');
    select.unmount();
  });

  it('has the arrow and the room of its size, and its class is on its box', async () => {
    const select = await mountSuspended(MagiciansNativeSelect, {
      props: { items: ['one'], modelValue: 'one' },
      attrs: { class: 'w-40' },
    });
    expect(select.classes()).toContain('w-40');
    const shown = select.find('select');
    expect(shown.classes()).toEqual(
      expect.arrayContaining(['appearance-none', 'pe-9', 'text-highlighted']),
    );
    expect(shown.classes()).not.toContain('w-40');
    await select.setProps({ size: 'xs', dimmed: true });
    expect(shown.classes()).toEqual(expect.arrayContaining(['pe-6', 'italic', 'text-muted']));
    select.unmount();
  });
});
