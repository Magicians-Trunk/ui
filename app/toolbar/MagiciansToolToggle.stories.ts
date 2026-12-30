import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { ref } from 'vue';
import MagiciansToolToggle from './MagiciansToolToggle.vue';

const meta: Meta<typeof MagiciansToolToggle> = {
  title: 'Toolbar/MagiciansToolToggle',
  component: MagiciansToolToggle,
  args: { icon: 'i-lucide-map', label: 'Minimap', says: 'Shows the Minimap', on: false },
};
export default meta;

/** A click turns it on or off, and its tooltip says what the next click does. */
export const Main: StoryObj<typeof MagiciansToolToggle> = {
  argTypes: { on: { control: false }, says: { control: false } },
  render: ({ on: first, ...args }) => ({
    components: { MagiciansToolToggle },
    setup: () => ({ args, on: ref(first) }),
    template: `<MagiciansToolToggle
      v-bind="args"
      :on="on"
      :says="on ? 'Hides the Minimap' : 'Shows the Minimap'"
      @click="on = !on"
    />`,
  }),
};

export const On: StoryObj<typeof MagiciansToolToggle> = {
  args: { on: true, says: 'Hides the Minimap' },
};

/** Its name shows after its icon. */
export const Named: StoryObj<typeof MagiciansToolToggle> = { args: { named: true } };

/** With no icon, its name shows alone. */
export const NameAlone: StoryObj<typeof MagiciansToolToggle> = {
  args: { icon: undefined, label: 'Show All', says: 'Shows every setting' },
};

const REASON = 'Open a document to change its Minimap';

export const DisabledOff: StoryObj<typeof MagiciansToolToggle> = { args: { reason: REASON } };

/** It keeps the look of a toggle that is on. */
export const DisabledOn: StoryObj<typeof MagiciansToolToggle> = {
  args: { on: true, says: 'Hides the Minimap', reason: REASON },
};
