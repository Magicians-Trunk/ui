import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagicError from '../app/components/MagicError.vue';

const meta: Meta<typeof MagicError> = { title: 'Shell/MagicError', component: MagicError };
export default meta;

export const WithDetails: StoryObj<typeof MagicError> = {
  args: {
    error: {
      code: 'NOT_FOUND',
      status: 404,
      message: 'No note with id n1',
      data: { id: 'n1' },
    },
  },
};

export const MessageOnly: StoryObj<typeof MagicError> = {
  args: { error: { code: 'UNAUTHORIZED', message: 'A bearer token is required' } },
};
