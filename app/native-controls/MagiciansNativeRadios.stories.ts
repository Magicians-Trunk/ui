import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { kept } from '../../.storybook/kept.ts';
import MagiciansNativeRadios from './MagiciansNativeRadios.vue';

// Storybook's types have no form for a generic component, so this one's `Meta` names none.
const meta: Meta = {
  title: 'Native controls/MagiciansNativeRadios',
  component: MagiciansNativeRadios,
};
export default meta;

export const Main: StoryObj<typeof MagiciansNativeRadios> = {
  args: {
    items: [
      {
        label: 'Edit',
        value: 'edit',
        says: 'Edits the text as it looks',
        description: 'Edits the text as it looks, in the editor.',
      },
      {
        label: 'Markdown',
        value: 'markdown',
        says: 'Edits the text as Markdown',
        description: 'Edits the text as Markdown, in the editor.',
      },
    ],
    legend: 'Opens in',
    legendHidden: false,
    modelValue: 'edit',
    cards: false,
    size: 'md',
    reason: undefined,
  },
  render: kept(MagiciansNativeRadios),
};
