import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { shallowRef, useTemplateRef, watchPostEffect } from 'vue';
import MagiciansPoppedPlaces from './MagiciansPoppedPlaces.vue';

/** The panels in windows of their own, by name, from which the story makes the `places`. */
interface Args {
  panes: string[];
  places?: never;
}

// Storybook's types have no form for a generic component, so this one's `Meta` names none.
const meta: Meta = {
  title: 'Windowing/MagiciansPoppedPlaces',
  component: MagiciansPoppedPlaces,
  argTypes: {
    panes: { control: 'object', description: 'The panels in windows of their own' },
    places: { table: { disable: true } },
  },
};
export default meta;

/** Two panels, each drawn into a box that stands in for the window of its own. */
export const Main: StoryObj<Args> = {
  args: { panes: ['History', 'Inspector'] },
  render: (args) => ({
    components: { MagiciansPoppedPlaces },
    setup() {
      const windows = useTemplateRef<HTMLElement[]>('windows');
      const places = shallowRef<{ pane: string; place: HTMLElement; back: string }[]>([]);
      // Vue fills the list of boxes in place, so this follows `panes`, once their boxes are drawn.
      watchPostEffect(() => {
        const drawn = new Map(windows.value!.map((place) => [place.dataset.pane, place]));
        places.value = args.panes.map((pane) => ({
          pane,
          place: drawn.get(pane)!,
          back: 'Puts this back in the Secondary Side Bar',
        }));
      });
      return { args, places };
    },
    template: `
      <div class="flex gap-4">
        <section
          v-for="pane in args.panes"
          :key="pane"
          ref="windows"
          class="h-40 w-64 rounded border border-default p-3 text-sm"
          :aria-label="pane"
          :data-pane="pane"
        />
        <MagiciansPoppedPlaces :places="places" v-slot="{ pane, back }">
          <p class="font-medium">{{ pane }}</p>
          <p class="text-muted">Goes back to {{ back }}</p>
        </MagiciansPoppedPlaces>
      </div>`,
  }),
};
