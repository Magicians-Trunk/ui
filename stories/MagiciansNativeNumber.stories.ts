import type { InputHTMLAttributes } from 'vue';
import type { ComponentPropsAndSlots, Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansNativeNumber from '../app/components/MagiciansNativeNumber.vue';

/** Its props, and the attributes it passes on to its `<input>`. */
type Args = ComponentPropsAndSlots<typeof MagiciansNativeNumber> &
  Pick<InputHTMLAttributes, 'min' | 'max' | 'step'>;

const meta: Meta<Args> = {
  title: 'Forms/MagiciansNativeNumber',
  component: MagiciansNativeNumber,
};
export default meta;

export const Default: StoryObj<Args> = {
  args: { label: 'CPUs', modelValue: 4, min: 1, max: 16, step: 1 },
};

export const Unavailable: StoryObj<Args> = {
  args: { label: 'CPUs', modelValue: 4, reason: 'This install keeps the size it was made with.' },
};
