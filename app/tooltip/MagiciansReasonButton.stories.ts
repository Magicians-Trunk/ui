import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansReasonButton from './MagiciansReasonButton.vue';

const meta: Meta<typeof MagiciansReasonButton> = {
  title: 'Tooltips/MagiciansReasonButton',
  component: MagiciansReasonButton,
};
export default meta;

/** A button with a `reason` is disabled, and its tooltip says why. */
export const Main: StoryObj<typeof MagiciansReasonButton> = {
  args: {
    label: 'Add it',
    says: 'Adds the note to your list',
    reason: undefined,
    loading: false,
  },
};

/** Each look of an icon button. */
const LOOKS = ['ghost', 'link', 'outline', 'soft', 'subtle', 'solid'];

/** Each look of an icon button, enabled and then disabled: a disabled icon is greyed out. */
export const IconButtons: StoryObj<{ color: 'neutral' | 'primary' }> = {
  argTypes: { color: { control: 'radio', options: ['neutral', 'primary'] } },
  args: { color: 'neutral' },
  render: (args) => ({
    components: { MagiciansReasonButton },
    setup: () => ({ LOOKS, args }),
    template: `
      <div class="flex flex-col gap-2 p-2">
        <div v-for="look in LOOKS" :key="look" class="flex items-center gap-2">
          <MagiciansReasonButton icon="i-lucide-trash-2" aria-label="Trash" :color="args.color" :variant="look" says="Moves the document to the Trash" />
          <MagiciansReasonButton icon="i-lucide-trash-2" aria-label="Trash" :color="args.color" :variant="look" reason="Choose a document to move to the Trash first" />
          <span class="text-xs text-muted">{{ look }}</span>
        </div>
      </div>`,
  }),
};
