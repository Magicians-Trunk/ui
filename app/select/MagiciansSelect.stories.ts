import type { HTMLAttributes } from 'vue';
import type { ComponentPropsAndSlots, Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansSelect from '../app/components/MagiciansSelect.vue';

/** Its props, and the `title` it passes on to its select, after the reasons. */
type Args = ComponentPropsAndSlots<typeof MagiciansSelect> & Pick<HTMLAttributes, 'title'>;

const meta: Meta<Args> = {
  title: 'Forms/MagiciansSelect',
  component: MagiciansSelect,
};
export default meta;

export const OneUnavailable: StoryObj<Args> = {
  args: {
    modelValue: 'none',
    title: 'Front matter',
    items: [
      { label: 'None', value: 'none' },
      {
        label: 'Draft',
        value: 'draft',
        unavailable: "The Draft always compiles, so it can't also be front or back matter.",
      },
      { label: 'Front', value: 'front' },
    ],
  },
};

export const OneNoted: StoryObj<Args> = {
  args: {
    modelValue: 'none',
    title: 'Front matter',
    items: [
      { label: 'None', value: 'none' },
      {
        label: 'Licence',
        value: 'licence',
        note: 'This folder is in the Draft, so its items compile here as front matter instead of in their place in the Draft.',
      },
      { label: 'Front', value: 'front' },
    ],
  },
};

/** The Inspector's Label select: each label with its colour, and No Label with none. */
export const Swatched: StoryObj<Args> = {
  args: {
    modelValue: 'red',
    title: 'Label',
    items: [
      { label: 'No Label', value: 'none' },
      { label: 'Red', value: 'red', swatch: '#fdb3bb' },
      { label: 'Green', value: 'green', swatch: '#a6e3a1' },
      { label: 'Blue', value: 'blue', swatch: '#7fb8f5' },
    ],
  },
};
