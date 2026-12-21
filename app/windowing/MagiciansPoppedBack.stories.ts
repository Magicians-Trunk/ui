import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansPoppedBack from './MagiciansPoppedBack.vue';

const meta: Meta<typeof MagiciansPoppedBack> = {
  title: 'Windowing/MagiciansPoppedBack',
  component: MagiciansPoppedBack,
};
export default meta;

export const Main: StoryObj<typeof MagiciansPoppedBack> = {
  args: { back: 'the Secondary Side Bar' },
};
