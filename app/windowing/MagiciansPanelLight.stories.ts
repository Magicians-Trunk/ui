import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansPanelLight from './MagiciansPanelLight.vue';

const meta: Meta<typeof MagiciansPanelLight> = {
  title: 'Windowing/MagiciansPanelLight',
  component: MagiciansPanelLight,
  render: (args) => ({
    components: { MagiciansPanelLight },
    setup: () => ({ args }),
    template:
      '<div class="relative h-40 w-60 bg-default p-4">Install<MagiciansPanelLight v-bind="args" /></div>',
  }),
};
export default meta;

/** The light round the group that a press on a row would change. */
export const Main: StoryObj<typeof MagiciansPanelLight> = { args: { shown: true } };

/** A border that stays, with a colour, a pattern and an opacity of its own. */
export const Dashed: StoryObj<typeof MagiciansPanelLight> = {
  args: { shown: true, colour: '#0ea5e9', pattern: 'dashed', opacity: 50 },
};
