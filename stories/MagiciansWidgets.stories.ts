import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansWidgetCard from '../app/components/MagiciansWidgetCard.vue';

const meta: Meta<typeof MagiciansWidgetCard> = {
  title: 'Launcher/MagiciansWidgetCard',
  component: MagiciansWidgetCard,
};
export default meta;
type Story = StoryObj<typeof MagiciansWidgetCard>;

const base = { id: 'w1', link: 'https://files.example.test/' };

export const Stat: Story = {
  args: {
    widget: {
      ...base,
      title: 'Disk used',
      kind: 'stat',
      data: { value: 42, unit: 'GB', label: 'of 500 GB' },
    },
  },
};

export const List: Story = {
  args: {
    widget: {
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
  },
};

export const LinkWidget: Story = {
  args: {
    widget: {
      ...base,
      title: 'Docs',
      kind: 'link',
      data: { href: 'https://docs.example.test/', label: 'Read the docs' },
    },
  },
};

export const StatusOk: Story = {
  args: {
    widget: {
      ...base,
      title: 'Backups',
      kind: 'status',
      data: { state: 'ok', message: 'Last run 2h ago' },
    },
  },
};

export const StatusError: Story = {
  args: {
    widget: {
      ...base,
      title: 'Backups',
      kind: 'status',
      data: { state: 'error', message: 'Disk full' },
    },
  },
};

export const LineChart: Story = {
  args: {
    widget: {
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
  },
};

export const BarChart: Story = {
  args: {
    widget: {
      ...base,
      title: 'Plays',
      kind: 'chart',
      data: {
        type: 'bar',
        series: [
          {
            name: 'plays',
            points: [
              { x: 1, y: 3 },
              { x: 2, y: 7 },
              { x: 3, y: 5 },
            ],
          },
        ],
      },
    },
  },
};
