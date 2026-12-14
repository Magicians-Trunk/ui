import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansTooltipSettings from '../app/components/MagiciansTooltipSettings.vue';

const meta: Meta<typeof MagiciansTooltipSettings> = {
  title: 'Forms/MagiciansTooltipSettings',
  // Storybook's `component` type has no form for a generic component, such as this one.
  component: MagiciansTooltipSettings as Meta<typeof MagiciansTooltipSettings>['component'],
};
export default meta;

export const TwoAreas: StoryObj<typeof MagiciansTooltipSettings> = {
  args: {
    areas: [
      { label: 'Binder', value: 'binder', where: 'the binder' },
      { label: 'Tabs', value: 'tabs', where: 'the row of open documents' },
    ],
    modelValue: {
      binder: { shown: false, hideIcons: false },
      tabs: { shown: true, hideIcons: false },
    },
  },
};
