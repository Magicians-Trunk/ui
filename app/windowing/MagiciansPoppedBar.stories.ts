import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansPoppedBar from './MagiciansPoppedBar.vue';

const meta: Meta<typeof MagiciansPoppedBar> = {
  title: 'Windowing/MagiciansPoppedBar',
  component: MagiciansPoppedBar,
};
export default meta;

export const Main: StoryObj<typeof MagiciansPoppedBar> = {
  args: { back: 'the Secondary Side Bar' },
};
