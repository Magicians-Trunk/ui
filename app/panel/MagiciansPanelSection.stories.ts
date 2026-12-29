import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import UButton from '@nuxt/ui/components/Button.vue';
import MagiciansPanelSection from './MagiciansPanelSection.vue';

const meta: Meta<typeof MagiciansPanelSection> = {
  title: 'Panels/MagiciansPanelSection',
  component: MagiciansPanelSection,
};
export default meta;

/** A group whose heading has a button that acts on its rows beside it. */
export const Main: StoryObj<typeof MagiciansPanelSection> = {
  args: { heading: 'Saved Searches' },
  render: (args) => ({
    components: { MagiciansPanelSection, UButton },
    setup: () => ({ args }),
    template: `
      <MagiciansPanelSection v-bind="args" class="w-64 text-sm">
        <template #actions>
          <UButton
            color="neutral"
            label="Save Search…"
            size="xs"
            title="Keeps the search under a name"
            variant="ghost"
          />
        </template>
        <ul>
          <li>Open questions</li>
          <li>Dates to check</li>
        </ul>
      </MagiciansPanelSection>`,
  }),
};
