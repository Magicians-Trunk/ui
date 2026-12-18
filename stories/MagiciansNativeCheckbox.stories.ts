import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansNativeCheckbox from '../app/components/MagiciansNativeCheckbox.vue';

const meta: Meta<typeof MagiciansNativeCheckbox> = {
  title: 'Forms/MagiciansNativeCheckbox',
  component: MagiciansNativeCheckbox,
};
export default meta;

export const Ticked: StoryObj<typeof MagiciansNativeCheckbox> = {
  args: { modelValue: true, label: 'Wrap', description: 'Over many lines' },
};

export const AsASwitch: StoryObj<typeof MagiciansNativeCheckbox> = {
  args: { modelValue: false, label: 'Binder', switch: true },
};
