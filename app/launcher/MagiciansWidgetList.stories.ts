import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansWidgetList from './MagiciansWidgetList.vue';

const meta: Meta<typeof MagiciansWidgetList> = {
  title: 'Widgets/MagiciansWidgetList',
  component: MagiciansWidgetList,
};
export default meta;

export const Main: StoryObj<typeof MagiciansWidgetList> = {
  args: {
    data: {
      items: [
        { label: 'Movie one', value: 'today', href: 'https://jf.example.test/1' },
        { label: 'Movie two', value: 'yesterday' },
      ],
    },
  },
};
