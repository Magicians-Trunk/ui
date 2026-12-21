import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { kept } from '../../.storybook/kept.ts';
import MagiciansNativeCheckbox from './MagiciansNativeCheckbox.vue';

const meta: Meta<typeof MagiciansNativeCheckbox> = {
  title: 'Native controls/MagiciansNativeCheckbox',
  component: MagiciansNativeCheckbox,
};
export default meta;

export const Main: StoryObj<typeof MagiciansNativeCheckbox> = {
  args: {
    modelValue: true,
    label: 'Wrap',
    description: 'Over many lines',
    size: 'md',
    switch: false,
    title: 'Wraps long lines',
    reason: undefined,
  },
  render: kept(MagiciansNativeCheckbox),
};
