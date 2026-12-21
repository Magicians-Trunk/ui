import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import type { ChartData } from './launcher.ts';
import MagiciansWidgetChart from './MagiciansWidgetChart.vue';

const TYPES: ChartData['type'][] = ['line', 'bar'];

/** What the widget shows, from which the story makes its `data`. */
interface Args extends ChartData {
  data?: never;
}

const meta: Meta<Args> = {
  title: 'Widgets/MagiciansWidgetChart',
  component: MagiciansWidgetChart,
  argTypes: {
    data: { table: { disable: true } },
    type: { control: 'select', options: TYPES, description: 'How the chart draws each series' },
    series: { control: 'object', description: 'What the chart draws' },
  },
};
export default meta;

export const Main: StoryObj<Args> = {
  args: {
    type: 'line',
    series: [
      {
        name: 'Requests',
        points: [
          { x: 'Mon', y: 3 },
          { x: 'Tue', y: 7 },
          { x: 'Wed', y: 5 },
        ],
      },
      {
        name: 'Failures',
        points: [
          { x: 'Mon', y: 1 },
          { x: 'Tue', y: 0 },
          { x: 'Wed', y: 2 },
        ],
      },
    ],
  },
  render: (args) => ({
    components: { MagiciansWidgetChart },
    setup: () => ({ args }),
    template: '<MagiciansWidgetChart :data="args" />',
  }),
};
