import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagicError from './MagicError.vue';

const meta: Meta<typeof MagicError> = {
  title: 'Dashboard frame/MagicError',
  component: MagicError,
};
export default meta;

/** Its Details show the status and the data, where the error has them. */
export const Main: StoryObj<typeof MagicError> = {
  args: {
    error: {
      code: 'NOT_FOUND',
      status: 404,
      message: 'No note with id n1',
      data: { id: 'n1' },
    },
  },
};
