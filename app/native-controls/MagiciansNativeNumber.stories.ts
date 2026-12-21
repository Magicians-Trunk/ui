import type { InputHTMLAttributes } from 'vue';
import type { ComponentPropsAndSlots, Meta, StoryObj } from '@storybook-vue/nuxt';
import { kept } from '../../.storybook/kept.ts';
import MagiciansNativeNumber from './MagiciansNativeNumber.vue';

/** Its props, and the attributes it passes on to its `<input>`. */
type Args = ComponentPropsAndSlots<typeof MagiciansNativeNumber> &
  Pick<InputHTMLAttributes, 'min' | 'max' | 'step'>;

const meta: Meta<Args> = {
  title: 'Native controls/MagiciansNativeNumber',
  component: MagiciansNativeNumber,
};
export default meta;

export const Main: StoryObj<Args> = {
  args: {
    label: 'CPUs',
    modelValue: 4,
    min: 1,
    max: 16,
    step: 1,
    size: 'md',
    title: 'Sets how many CPUs the install uses',
    optional: false,
    reason: undefined,
  },
  render: kept(MagiciansNativeNumber),
};
