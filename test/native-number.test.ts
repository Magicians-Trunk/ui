import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import MagiciansNativeNumber from '../app/components/MagiciansNativeNumber.vue';

describe("the system's own number field", () => {
  it('is named by its label above it, and takes what it is given', async () => {
    const field = await mountSuspended(MagiciansNativeNumber, {
      props: { modelValue: 4, label: 'CPUs' },
      attrs: { class: 'mt-2', min: '1', max: '16', title: 'For the VM', 'data-testid': 'cpus' },
    });
    const input = field.find<HTMLInputElement>('input[type=number]');
    expect(field.element.tagName).toBe('LABEL');
    expect(field.classes()).toEqual(expect.arrayContaining(['mt-2', 'text-sm']));
    expect(input.classes()).not.toContain('mt-2');
    expect(input.attributes()).toMatchObject({
      min: '1',
      max: '16',
      title: 'For the VM',
      'data-testid': 'cpus',
    });
    expect(input.attributes('readonly')).toBeUndefined();
    expect(input.element.value).toBe('4');
    expect(input.element.labels![0]!.textContent).toContain('CPUs');
    expect(input.attributes('aria-describedby')).toBeUndefined();
    await field.setProps({ description: 'For the VM' });
    const described = field.element.querySelector(`[id="${input.attributes('aria-describedby')}"]`);
    expect(described!.textContent.trim()).toBe('For the VM');
    await field.setProps({ size: 'xs' });
    expect(field.classes()).toContain('text-xs');
    field.unmount();
  });

  it('tells of each number typed that it allows, and once left shows the number it is given', async () => {
    const field = await mountSuspended(MagiciansNativeNumber, {
      props: { modelValue: 4 },
      attrs: { min: '1', max: '16', step: '1' },
    });
    const input = field.find<HTMLInputElement>('input');
    await input.setValue('8');
    expect(field.emitted('update:modelValue')).toEqual([[8]]);
    for (const refused of ['', '0', '17', '2.5']) {
      await input.setValue(refused);
    }
    expect(field.emitted('update:modelValue')).toEqual([[8]]);
    await input.trigger('change');
    await flushPromises();
    expect(input.element.value).toBe('4');
    await field.setProps({ modelValue: undefined });
    await input.trigger('change');
    await flushPromises();
    expect(input.element.value).toBe('');
    field.unmount();
  });

  it('tells of no number once an optional one is emptied, but not of text that is no number', async () => {
    const field = await mountSuspended(MagiciansNativeNumber, {
      props: { modelValue: 4, optional: true },
    });
    const input = field.find<HTMLInputElement>('input');
    await input.setValue('');
    expect(field.emitted('update:modelValue')).toEqual([[undefined]]);
    Object.defineProperty(input.element, 'validity', { value: { badInput: true, valid: false } });
    await input.trigger('input');
    expect(field.emitted('update:modelValue')).toEqual([[undefined]]);
    field.unmount();
  });

  it('keeps an aria-disabled it is given, read only, and keeps its number', async () => {
    const field = await mountSuspended(MagiciansNativeNumber, {
      props: { modelValue: 4 },
      attrs: { 'aria-disabled': true },
    });
    const input = field.find<HTMLInputElement>('input');
    expect(input.attributes()).toMatchObject({ 'aria-disabled': 'true', readonly: '' });
    await input.setValue('8');
    expect(field.emitted('update:modelValue')).toBeUndefined();
    field.unmount();
  });

  it("stays in reach while it can't be changed, says why, and keeps its number", async () => {
    const field = await mountSuspended(MagiciansNativeNumber, {
      props: { modelValue: 4, reason: 'This install keeps its size.' },
      attrs: { title: 'For the VM' },
    });
    const input = field.find<HTMLInputElement>('input');
    expect(input.attributes()).toMatchObject({
      'aria-disabled': 'true',
      'aria-description': 'This install keeps its size.',
      title: 'This install keeps its size.',
      readonly: '',
    });
    expect(input.attributes('disabled')).toBeUndefined();
    await input.setValue('8');
    expect(field.emitted('update:modelValue')).toBeUndefined();
    await field.setProps({ reason: undefined });
    expect(input.attributes('aria-disabled')).toBeUndefined();
    expect(input.attributes('title')).toBe('For the VM');
    field.unmount();
  });
});
