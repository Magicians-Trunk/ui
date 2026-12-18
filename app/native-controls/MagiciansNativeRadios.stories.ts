import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansNativeRadios from '../app/components/MagiciansNativeRadios.vue';

const meta: Meta<typeof MagiciansNativeRadios> = {
  title: 'Forms/MagiciansNativeRadios',
  // Storybook's `component` type has no form for a generic component, such as this one.
  component: MagiciansNativeRadios as Meta<typeof MagiciansNativeRadios>['component'],
};
export default meta;

const items = [
  { label: 'Edit', value: 'edit', says: 'Edits the text as it looks' },
  { label: 'Markdown', value: 'markdown', says: 'Edits the text as Markdown' },
];

export const InARow: StoryObj<typeof MagiciansNativeRadios> = {
  args: { items, legend: 'Opens in', modelValue: 'edit' },
};

export const AsCards: StoryObj<typeof MagiciansNativeRadios> = {
  args: {
    items: items.map((item) => ({ ...item, description: `${item.says}, in the editor.` })),
    legend: 'Opens in',
    modelValue: 'markdown',
    cards: true,
  },
};

export const Unavailable: StoryObj<typeof MagiciansNativeRadios> = {
  args: { items, legend: 'Opens in', modelValue: 'edit', reason: 'Open a project first.' },
};
