import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { kept } from '../../.storybook/kept.ts';
import MagiciansTooltipSettings from './MagiciansTooltipSettings.vue';

// Storybook's types have no form for a generic component, so this one's `Meta` names none.
const meta: Meta = {
  title: 'Tooltips/MagiciansTooltipSettings',
  component: MagiciansTooltipSettings,
};
export default meta;

export const Main: StoryObj<typeof MagiciansTooltipSettings> = {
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
  render: kept(MagiciansTooltipSettings),
};
