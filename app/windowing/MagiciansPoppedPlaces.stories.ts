import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { computed, useTemplateRef } from 'vue';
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
      const places = computed(() =>
        (windows.value ?? []).map((place) => ({
          pane: place.dataset.pane!,
          place,
          back: 'the Secondary Side Bar',
        })),
      );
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
