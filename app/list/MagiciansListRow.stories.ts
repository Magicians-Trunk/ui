import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansListRow from './MagiciansListRow.vue';

const meta: Meta<typeof MagiciansListRow> = {
  title: 'Panels/MagiciansListRow',
  component: MagiciansListRow,
};
export default meta;

/** The row that the list is at, between one that a click chooses and one that it can't. */
export const Main: StoryObj<typeof MagiciansListRow> = {
  args: { current: true, says: 'Shows what this commit changed' },
  render: (args) => ({
    components: { MagiciansListRow },
    setup: () => ({ args }),
    template: `
      <div class="w-64">
        <MagiciansListRow says="Shows what this commit changed">Add the guide</MagiciansListRow>
        <MagiciansListRow v-bind="args">Correct the dates</MagiciansListRow>
        <MagiciansListRow says="Shows what this commit changed" reason="Another commit loads now">
          Start the project
        </MagiciansListRow>
      </div>`,
  }),
};
