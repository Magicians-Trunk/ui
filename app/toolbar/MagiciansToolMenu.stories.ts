import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { computed, ref } from 'vue';
import MagiciansToolMenu from './MagiciansToolMenu.vue';

const meta: Meta<typeof MagiciansToolMenu> = {
  title: 'Toolbar/MagiciansToolMenu',
  component: MagiciansToolMenu,
  args: {
    name: 'Layout',
    value: 'Side by side',
    says: 'Chooses the layout, now Side by side',
    items: [],
    short: true,
  },
};
export default meta;

const LAYOUTS = [
  { label: 'Side by side', title: 'Shows the two versions in two columns' },
  { label: 'Inline', title: 'Shows the changes in one column' },
];

/** A choice of the menu is its new value. */
export const Main: StoryObj<typeof MagiciansToolMenu> = {
  argTypes: { value: { control: false }, says: { control: false }, items: { control: false } },
  render: ({ value: first, ...args }) => ({
    components: { MagiciansToolMenu },
    setup() {
      const value = ref(first);
      const items = computed(() =>
        LAYOUTS.map((each) => ({
          ...each,
          type: 'checkbox' as const,
          checked: each.label === value.value,
          onSelect: () => (value.value = each.label),
        })),
      );
      return { args, value, items };
    },
    template: `<div class="flex"><MagiciansToolMenu
      v-bind="args"
      :items="items"
      :says="'Chooses the layout, now ' + value"
      :value="value"
    /></div>`,
  }),
};

/** In a narrow bar, it cuts its value, and its tooltip gives the whole. */
export const Narrow: StoryObj<typeof MagiciansToolMenu> = {
  args: {
    name: 'The older version',
    value: 'a1b2c3d Moves the seeds to the shed',
    says: 'Chooses the older version, now a1b2c3d Moves the seeds to the shed',
    short: false,
  },
  decorators: [() => ({ template: '<div class="flex w-24"><story /></div>' })],
};

export const Disabled: StoryObj<typeof MagiciansToolMenu> = {
  args: { reason: 'There are no versions to compare yet.' },
};
