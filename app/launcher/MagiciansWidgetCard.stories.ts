import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { computed } from 'vue';
import type { Widget, WidgetBase } from './launcher.ts';
import MagiciansWidgetCard from './MagiciansWidgetCard.vue';

/** What a widget of one kind has beside its title and its link. */
type BodyOf<Kind extends Widget['kind']> = Omit<Extract<Widget, { kind: Kind }>, keyof WidgetBase>;

/** The body of a widget of each kind, by the name that the story's control gives it. */
const BODIES = {
  stat: {
    kind: 'stat',
    data: { value: 42, unit: 'GB', label: 'of 500 GB' },
  },
  list: {
    kind: 'list',
    data: {
      items: [
        { label: 'Movie one', value: 'today', href: 'https://jf.example.test/1' },
        { label: 'Movie two', value: 'yesterday' },
      ],
    },
  },
  link: {
    kind: 'link',
    data: { href: 'https://docs.example.test/', label: 'Read the docs' },
  },
  status: {
    kind: 'status',
    data: { state: 'ok', message: 'Last run 2h ago' },
  },
  chart: {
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
} satisfies { [Kind in Widget['kind']]: BodyOf<Kind> };

/** What the story makes the card's `widget` from. */
interface Args {
  title: string;
  link: string;
  kind: Widget['kind'];
  widget?: never;
}

const meta: Meta<Args> = {
  title: 'Cards/MagiciansWidgetCard',
  component: MagiciansWidgetCard,
  argTypes: {
    title: { control: 'text', description: 'The title of the card' },
    link: { control: 'text', description: 'Where the button of the card leads' },
    kind: {
      control: 'select',
      options: Object.keys(BODIES),
      description: 'The kind of widget that the card shows',
    },
    widget: { table: { disable: true } },
  },
};
export default meta;

export const Main: StoryObj<Args> = {
  args: { title: 'Files', link: 'https://files.example.test/', kind: 'stat' },
  render: (args) => ({
    components: { MagiciansWidgetCard },
    setup() {
      const widget = computed<Widget>(() => ({
        id: 'files',
        title: args.title,
        link: args.link,
        ...BODIES[args.kind],
      }));
      return { widget };
    },
    template: '<MagiciansWidgetCard :widget="widget" />',
  }),
};
