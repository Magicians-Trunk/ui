import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { useTemplateRef } from 'vue';
import MagiciansPoppedPlace from './MagiciansPoppedPlace.vue';

/** The text of the panel, which the story draws in its place. */
interface Args {
  text: string;
  place?: never;
}

const meta: Meta<Args> = {
  title: 'Windowing/MagiciansPoppedPlace',
  component: MagiciansPoppedPlace,
  argTypes: {
    text: { control: 'text', description: 'What the panel shows' },
    place: { table: { disable: true } },
  },
};
export default meta;

/** A panel, drawn into a box that stands in for the window of its own. */
export const Main: StoryObj<Args> = {
  args: { text: 'Word count: 1,200' },
  render: (args) => ({
    components: { MagiciansPoppedPlace },
    setup: () => ({ args, place: useTemplateRef<HTMLElement>('place') }),
    template: `
      <section
        ref="place"
        class="h-40 w-64 rounded border border-default p-3 text-sm"
        aria-label="Inspector"
      />
      <MagiciansPoppedPlace v-if="place" :place="place">
        <p class="font-medium">Inspector</p>
        <p class="text-muted">{{ args.text }}</p>
      </MagiciansPoppedPlace>`,
  }),
};
