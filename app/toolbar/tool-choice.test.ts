import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { DropdownMenuItem } from '@nuxt/ui';
import { describe, expect, it } from 'vite-plus/test';
import MagiciansToolButton from './MagiciansToolButton.vue';
import MagiciansToolChoice from './MagiciansToolChoice.vue';

const ITEMS = [
  { label: 'MultiMarkdown', value: 'mmd' },
  { label: 'Plain Text', value: 'txt', unavailable: 'A compile writes Markdown' },
  { label: 'Pandoc', value: 'pandoc', swatch: 'red', note: 'It shares an ID.' },
];
const props = { name: 'Compile for', says: 'Chooses the file type', items: ITEMS };

describe('MagiciansToolChoice', () => {
  it('shows only its value, with its name for a screen reader and the whole value in its tooltip', async () => {
    const choice = await mountSuspended(MagiciansToolChoice, {
      props: { ...props, modelValue: 'mmd' },
      attrs: { 'data-testid': 'file-type' },
    });
    const button = choice.get('button');
    expect(button.text()).toBe('MultiMarkdown');
    expect(button.attributes()).toMatchObject({
      'aria-label': 'Compile for, MultiMarkdown',
      'data-testid': 'file-type',
      title: 'MultiMarkdown\nChooses the file type',
    });
  });

  it('ticks its value, gives why another is off, and tells the choice of one', async () => {
    const choice = await mountSuspended(MagiciansToolChoice, {
      props: { ...props, modelValue: 'mmd' },
    });
    const items: DropdownMenuItem[] = choice
      .findComponent({ name: 'MagiciansToolMenu' })
      .props('items');
    expect(items.map(({ checked }) => checked)).toEqual([true, false, false]);
    expect(items[1]).toMatchObject({ 'aria-disabled': 'true', title: ITEMS[1]!.unavailable });
    expect(items[2]).toMatchObject({ swatch: 'red', title: 'It shares an ID.' });
    const off = new Event('select', { cancelable: true });
    items[1]!.onSelect!(off);
    expect(off.defaultPrevented).toBe(true);
    expect(choice.emitted('update:modelValue')).toBeUndefined();
    items[2]!.onSelect!(new Event('select'));
    expect(choice.emitted('update:modelValue')).toEqual([['pandoc']]);
  });

  it('says why nothing can be chosen, and shows what stands for no value', async () => {
    const choice = await mountSuspended(MagiciansToolChoice, {
      props: { ...props, none: 'No format', reason: 'The project has no format.' },
    });
    const button = choice.get('button');
    expect(button.text()).toBe('No format');
    expect(button.attributes()).toMatchObject({
      'aria-disabled': 'true',
      title: 'The project has no format.',
    });
  });

  it('draws the dot of a marked choice in the list', async () => {
    const choice = await mountSuspended(MagiciansToolChoice, {
      attachTo: document.body,
      props: { ...props, modelValue: 'mmd', open: true },
    });
    const rows = [...document.querySelectorAll('[role=menuitemcheckbox]')];
    expect(rows.map((row) => row.querySelector('[data-swatch]') !== null)).toEqual([
      false,
      false,
      true,
    ]);
    choice.unmount();
  });
});

describe('MagiciansToolButton while its action runs', () => {
  it('turns a wheel in place of its icon, and is busy', async () => {
    const button = await mountSuspended(MagiciansToolButton, {
      props: { icon: 'i-lucide-undo-2', label: 'Undo', says: 'Takes it back', busy: true },
    });
    expect(button.attributes('aria-busy')).toBe('true');
    expect(button.html()).toContain('animate-spin');
    await button.setProps({ busy: false });
    expect(button.attributes()).not.toHaveProperty('aria-busy');
    expect(button.html()).not.toContain('animate-spin');
  });
});
