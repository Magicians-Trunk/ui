import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansStatusBadge from '../app/components/MagiciansStatusBadge.vue';
import { stateWords } from '../app/utils/state-words.ts';

const meta: Meta<typeof MagiciansStatusBadge> = {
  title: 'Status/MagiciansStatusBadge',
  component: MagiciansStatusBadge,
  argTypes: {
    state: { control: 'select', options: [...Object.keys(stateWords), 'something-new'] },
  },
};
export default meta;

/** A SERVICE that is up. */
export const Running: StoryObj<typeof MagiciansStatusBadge> = { args: { state: 'running' } };

/** A SERVICE whose dashboard can't reach its health check. */
export const NotAnswering: StoryObj<typeof MagiciansStatusBadge> = { args: { state: 'error' } };

/** A state the map doesn't know shows as it is. */
export const Unknown: StoryObj<typeof MagiciansStatusBadge> = { args: { state: 'something-new' } };
