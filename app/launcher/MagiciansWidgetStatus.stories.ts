import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import type { StatusData } from './launcher.ts';
import MagiciansWidgetStatus from './MagiciansWidgetStatus.vue';

const STATES: StatusData['state'][] = ['ok', 'warning', 'error', 'unknown'];

/** What the widget shows, from which the story makes its `data`. */
interface Args extends StatusData {
  data?: never;
}

const meta: Meta<Args> = {
  title: 'Widgets/MagiciansWidgetStatus',
  component: MagiciansWidgetStatus,
  argTypes: {
    data: { table: { disable: true } },
    state: { control: 'select', options: STATES, description: 'What the widget reads' },
    message: { control: 'text', description: 'What the widget says beside its state' },
  },
};
export default meta;

export const Main: StoryObj<Args> = {
  args: { state: 'ok', message: 'Last run 2h ago' },
  render: (args) => ({
    components: { MagiciansWidgetStatus },
    setup: () => ({ args }),
    template: '<MagiciansWidgetStatus :data="args" />',
  }),
};
