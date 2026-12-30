import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import UIcon from '@nuxt/ui/components/Icon.vue';
import MagiciansTreeFold from './MagiciansTreeFold.vue';
import MagiciansTreeName from './MagiciansTreeName.vue';

const meta: Meta<typeof MagiciansTreeName> = {
  title: 'Tree and reader/MagiciansTreeName',
  component: MagiciansTreeName,
};
export default meta;

/** The name of a row, after the button that folds the row. */
export const Main: StoryObj<typeof MagiciansTreeName> = {
  args: { says: 'Guide' },
  render: (args) => ({
    components: { MagiciansTreeFold, MagiciansTreeName, UIcon },
    setup: () => ({ args }),
    template: `
      <div class="flex w-64 items-center text-sm">
        <MagiciansTreeFold holds open says="Folds Guide" />
        <MagiciansTreeName v-bind="args">
          <UIcon class="size-4 shrink-0 text-muted" name="i-lucide-folder-open" />
          <span class="truncate">Guide</span>
        </MagiciansTreeName>
      </div>`,
  }),
};
