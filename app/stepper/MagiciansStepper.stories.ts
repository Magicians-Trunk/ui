import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansStepper from '../app/components/MagiciansStepper.vue';

const meta: Meta<typeof MagiciansStepper> = {
  title: 'Forms/MagiciansStepper',
  component: MagiciansStepper,
};
export default meta;

export const OnTheFirstStep: StoryObj<typeof MagiciansStepper> = {
  args: {
    modelValue: 0,
    steps: [
      { title: 'What to make', says: 'What to make is open' },
      { title: 'How each part looks', says: 'Goes to How each part looks' },
      { title: 'What goes in', says: 'Goes to What goes in' },
    ],
  },
};

export const OnTheLastStep: StoryObj<typeof MagiciansStepper> = {
  args: {
    modelValue: 2,
    steps: [
      { title: 'What to make', says: 'Goes to What to make' },
      { title: 'How each part looks', says: 'Goes to How each part looks' },
      { title: 'What goes in', says: 'What goes in is open' },
    ],
  },
};
