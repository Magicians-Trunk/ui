import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansStatusBadge from './MagiciansStatusBadge.vue';
import { stateWords } from './state-words.ts';

const meta: Meta<typeof MagiciansStatusBadge> = {
  title: 'Cards/MagiciansStatusBadge',
  component: MagiciansStatusBadge,
  // The last is a state that the words don't know, which shows as it is.
  argTypes: {
    state: { control: 'select', options: [...Object.keys(stateWords), 'something-new'] },
  },
};
export default meta;

export const Main: StoryObj<typeof MagiciansStatusBadge> = { args: { state: 'running' } };
