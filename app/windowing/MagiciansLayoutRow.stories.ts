import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { ref } from 'vue';
import MagiciansLayoutRow from './MagiciansLayoutRow.vue';

const layouts = [
  { id: 'Write', label: 'Write', icon: 'i-lucide-pen-line', says: 'Shows the Write layout' },
  { id: 'Read', label: 'Read', icon: 'i-lucide-book-open', says: 'Shows the Read layout' },
];

const meta: Meta<typeof MagiciansLayoutRow> = {
  title: 'Windowing/MagiciansLayoutRow',
  component: MagiciansLayoutRow,
  args: { layouts, used: 'Write', label: 'Layouts' },
};
export default meta;

/** A press of a layout puts it in use. */
export const Main: StoryObj<typeof MagiciansLayoutRow> = {
  argTypes: { used: { control: false } },
  render: ({ used: first, ...args }) => ({
    components: { MagiciansLayoutRow },
    setup: () => ({ args, used: ref(first) }),
    template: `<MagiciansLayoutRow v-bind="args" :used="used" @choose="used = $event" />`,
  }),
};

/** A bar with no room for the names shows the icons alone. */
export const Narrow: StoryObj<typeof MagiciansLayoutRow> = {
  decorators: [() => ({ template: '<div class="flex w-16"><story /></div>' })],
};

export const Disabled: StoryObj<typeof MagiciansLayoutRow> = {
  args: {
    layouts: layouts.map((each) => ({ ...each, reason: 'Wait until the book is saved' })),
  },
};
