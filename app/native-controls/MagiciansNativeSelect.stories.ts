import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansNativeSelect from '../app/components/MagiciansNativeSelect.vue';

const meta: Meta<typeof MagiciansNativeSelect> = {
  title: 'Forms/MagiciansNativeSelect',
  // Storybook's `component` type has no form for a generic component, such as this one.
  component: MagiciansNativeSelect as Meta<typeof MagiciansNativeSelect>['component'],
};
export default meta;

export const Chosen: StoryObj<typeof MagiciansNativeSelect> = {
  args: {
    items: [
      { label: 'The last 7 days', value: '7' },
      { label: 'The last 30 days', value: '30' },
    ],
    modelValue: '7',
  },
  // Storybook passes an arg that is no prop as a slot, so the select's title is in the template.
  render: (args) => ({
    components: { MagiciansNativeSelect },
    setup: () => ({ args }),
    template: '<MagiciansNativeSelect v-bind="args" title="Shows the costs of this many days" />',
  }),
};

export const WithItsPlaceholder: StoryObj<typeof MagiciansNativeSelect> = {
  args: { items: ['alpha', 'beta'], placeholder: 'Pick a model' },
};
