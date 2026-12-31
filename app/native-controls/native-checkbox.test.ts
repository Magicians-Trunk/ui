import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import MagiciansNativeCheckbox from './MagiciansNativeCheckbox.vue';

describe("the system's own tick box", () => {
  it('is named by its label, described by what is under it, and takes what it is given', async () => {
    const box = await mountSuspended(MagiciansNativeCheckbox, {
      props: { modelValue: true, label: 'Wrap', description: 'Over many lines' },
      attrs: { class: 'ps-6', title: 'Wrap the text', 'data-testid': 'wrap' },
    });
    const input = box.find<HTMLInputElement>('input[type=checkbox]');
    expect(box.element.tagName).toBe('LABEL');
    expect(box.classes()).toContain('ps-6');
    expect(input.classes()).not.toContain('ps-6');
    expect(input.attributes()).toMatchObject({ title: 'Wrap the text', 'data-testid': 'wrap' });
    expect(input.attributes('role')).toBeUndefined();
    expect(input.element.checked).toBe(true);
    expect(input.element.labels![0]!.textContent).toContain('Wrap');
    const described = box.element.querySelector(`[id="${input.attributes('aria-describedby')}"]`);
    expect(described!.textContent.trim()).toBe('Over many lines');
    expect(box.classes()).toContain('text-sm');
    await box.setProps({ size: 'xs' });
    expect(box.classes()).toContain('text-xs');
    box.unmount();
  });

  it('tells of a tick, and stays as it was until it is given that tick', async () => {
    const box = await mountSuspended(MagiciansNativeCheckbox, { props: { label: 'Wrap' } });
    const input = box.find<HTMLInputElement>('input');
    expect(input.attributes('aria-describedby')).toBeUndefined();
    expect(input.element.checked).toBe(false);
    await input.setValue(true);
    await flushPromises();
    expect(box.emitted('update:modelValue')).toEqual([[true]]);
    expect(input.element.checked).toBe(false);
    await box.setProps({ modelValue: true });
    expect(input.element.checked).toBe(true);
    box.unmount();
  });

  it('keeps its dash after a press that the page above does not take', async () => {
    const box = await mountSuspended(MagiciansNativeCheckbox, {
      props: { label: 'Wrap', reason: 'Turn on Lines first.' },
      attrs: { indeterminate: true },
    });
    const input = box.find<HTMLInputElement>('input');
    expect(input.element.indeterminate).toBe(true);
    // As a browser does on a press.
    input.element.indeterminate = false;
    await input.setValue(true);
    await flushPromises();
    expect(input.element.indeterminate).toBe(true);
    box.unmount();
  });

  it("stays in reach while it can't be ticked, says why, and keeps its tick", async () => {
    const box = await mountSuspended(MagiciansNativeCheckbox, {
      props: { label: 'Wrap', reason: 'Turn on Lines first.' },
      attrs: { title: 'Wrap the text' },
    });
    const input = box.find<HTMLInputElement>('input');
    expect(input.attributes()).toMatchObject({
      'aria-disabled': 'true',
      'aria-description': 'Turn on Lines first.',
      title: 'Turn on Lines first.',
    });
    expect(input.attributes('disabled')).toBeUndefined();
    await input.setValue(true);
    await flushPromises();
    expect(box.emitted('update:modelValue')).toBeUndefined();
    expect(input.element.checked).toBe(false);
    await box.setProps({ reason: undefined });
    expect(input.attributes('aria-disabled')).toBeUndefined();
    expect(input.attributes('title')).toBe('Wrap the text');
    box.unmount();
  });

  it('keeps an aria-disabled it is given, beside its tooltip, and keeps its tick', async () => {
    const box = await mountSuspended(MagiciansNativeCheckbox, {
      props: { label: 'Wrap', title: 'Turn on Lines first.' },
      attrs: { 'aria-disabled': 'true' },
    });
    const input = box.find<HTMLInputElement>('input');
    expect(input.attributes()).toMatchObject({
      'aria-disabled': 'true',
      title: 'Turn on Lines first.',
    });
    expect(input.attributes('aria-description')).toBeUndefined();
    await input.setValue(true);
    await flushPromises();
    expect(box.emitted('update:modelValue')).toBeUndefined();
    expect(input.element.checked).toBe(false);
    box.unmount();
  });

  it('is read out as a switch where it turns something on and off, and needs no label of its own', async () => {
    const box = await mountSuspended(MagiciansNativeCheckbox, {
      props: { switch: true },
      attrs: { 'aria-label': 'Run it' },
    });
    const input = box.find('input[type=checkbox]');
    expect(input.attributes()).toMatchObject({ role: 'switch', 'aria-label': 'Run it' });
    expect(box.find('span').exists()).toBe(false);
    box.unmount();
  });
});
