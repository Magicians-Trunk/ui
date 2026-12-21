import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansWidgetStat from './MagiciansWidgetStat.vue';

const meta: Meta<typeof MagiciansWidgetStat> = {
  title: 'Widgets/MagiciansWidgetStat',
  component: MagiciansWidgetStat,
};
export default meta;

export const Main: StoryObj<typeof MagiciansWidgetStat> = {
  args: { data: { value: 42, unit: 'GB', label: 'of 500 GB' } },
};
