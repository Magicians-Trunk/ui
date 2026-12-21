import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import type { Widget } from './launcher.ts';
import MagiciansWidgetCard from './MagiciansWidgetCard.vue';

const base = { id: 'w1', link: 'https://files.example.test/' };
/** A widget of each kind, by the name that the story's control gives it. */
const WIDGETS: Record<Widget['kind'], Widget> = {
  stat: {
    ...base,
    title: 'Disk used',
    kind: 'stat',
    data: { value: 42, unit: 'GB', label: 'of 500 GB' },
  },
  list: {
    ...base,
    title: 'Recently added',
    kind: 'list',
    data: {
      items: [
        { label: 'Movie one', value: 'today', href: 'https://jf.example.test/1' },
        { label: 'Movie two', value: 'yesterday' },
      ],
    },
  },
  link: {
    ...base,
    title: 'Docs',
    kind: 'link',
    data: { href: 'https://docs.example.test/', label: 'Read the docs' },
  },
  status: {
    ...base,
    title: 'Backups',
    kind: 'status',
    data: { state: 'ok', message: 'Last run 2h ago' },
  },
  chart: {
    ...base,
    title: 'Requests',
    kind: 'chart',
    data: {
      type: 'line',
      series: [
        {
          name: 'req/s',
          points: [
            { x: 'Mon', y: 3 },
            { x: 'Tue', y: 7 },
            { x: 'Wed', y: 5 },
          ],
        },
      ],
    },
  },
};

/** The kind of widget that the card shows, from which the story makes the card's `widget`. */
interface Args {
  kind: Widget['kind'];
  widget?: never;
}

const meta: Meta<Args> = {
  title: 'Cards/MagiciansWidgetCard',
  component: MagiciansWidgetCard,
  argTypes: {
    kind: {
      control: 'select',
      options: Object.keys(WIDGETS),
      description: 'The kind of widget that the card shows',
    },
    widget: { table: { disable: true } },
  },
};
export default meta;

export const Main: StoryObj<Args> = {
  args: { kind: 'stat' },
  render: (args) => ({
    components: { MagiciansWidgetCard },
    setup: () => ({ args, WIDGETS }),
    template: '<MagiciansWidgetCard :widget="WIDGETS[args.kind]" />',
  }),
};
