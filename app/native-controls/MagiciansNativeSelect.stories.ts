import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { kept } from '../../.storybook/kept.ts';
import MagiciansNativeSelect from './MagiciansNativeSelect.vue';

// Storybook's types have no form for a generic component, so this one's `Meta` names none.
const meta: Meta = {
  title: 'Native controls/MagiciansNativeSelect',
  component: MagiciansNativeSelect,
};
export default meta;

export const Main: StoryObj<typeof MagiciansNativeSelect> = {
  args: {
    items: [
      { label: 'The last 7 days', value: '7' },
      { label: 'The last 30 days', value: '30' },
    ],
    modelValue: '7',
    placeholder: 'Pick a range',
    size: 'md',
  },
  render: kept(MagiciansNativeSelect, { title: 'Shows the costs of this many days' }),
};
