import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { ref } from 'vue';
import MagiciansToolChoice from './MagiciansToolChoice.vue';

const meta: Meta<typeof MagiciansToolChoice> = {
  title: 'Toolbar/MagiciansToolChoice',
  component: MagiciansToolChoice,
  args: {
    name: 'Compile for',
    says: 'Chooses the file type',
    modelValue: 'mmd',
    items: [
      { label: 'MultiMarkdown (.md)', value: 'mmd' },
      { label: 'Pandoc (.docx)', value: 'docx', swatch: 'orange', note: 'It shares its ID.' },
      { label: 'Plain Text (.txt)', value: 'txt', unavailable: 'A compile writes Markdown' },
    ],
  },
};
export default meta;

/** A choice of the menu is its new value. One row has a dot, and one can't be chosen. */
export const Main: StoryObj<typeof MagiciansToolChoice> = {
  argTypes: { modelValue: { control: false } },
  render: ({ modelValue: first, ...args }) => ({
    components: { MagiciansToolChoice },
    setup: () => ({ args, value: ref(first) }),
    template: '<div class="flex"><MagiciansToolChoice v-bind="args" v-model="value" /></div>',
  }),
};

export const Disabled: StoryObj<typeof MagiciansToolChoice> = {
  args: { reason: 'The project has no compile format.' },
  decorators: [() => ({ template: '<div class="flex"><story /></div>' })],
};
