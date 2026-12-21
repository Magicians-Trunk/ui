import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansWidgetLink from './MagiciansWidgetLink.vue';

const meta: Meta<typeof MagiciansWidgetLink> = {
  title: 'Widgets/MagiciansWidgetLink',
  component: MagiciansWidgetLink,
};
export default meta;

export const Main: StoryObj<typeof MagiciansWidgetLink> = {
  args: { data: { href: 'https://docs.example.test/', label: 'Read the docs' } },
};
