import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import MagiciansReasonButton from '../app/components/MagiciansReasonButton.vue';

const meta: Meta<typeof MagiciansReasonButton> = {
  title: 'Forms/MagiciansReasonButton',
  component: MagiciansReasonButton,
};
export default meta;

export const Disabled: StoryObj<typeof MagiciansReasonButton> = {
  args: {
    label: 'Add it',
    says: 'Adds the note to your list',
    reason: 'Fill in the fields above first',
  },
};

export const Enabled: StoryObj<typeof MagiciansReasonButton> = {
  args: { label: 'Add it', says: 'Adds the note to your list' },
};

/** Each look of an icon button, enabled and then disabled: a disabled icon is greyed out. */
const LOOKS = ['ghost', 'link', 'outline', 'soft', 'subtle', 'solid'];

const iconButtons = (color: 'neutral' | 'primary') => ({
  components: { MagiciansReasonButton },
  setup: () => ({ LOOKS, color }),
  template: `
    <div class="flex flex-col gap-2 p-2">
      <div v-for="look in LOOKS" :key="look" class="flex items-center gap-2">
        <MagiciansReasonButton icon="i-lucide-trash-2" aria-label="Trash" :color="color" :variant="look" says="Moves the document to the Trash" />
        <MagiciansReasonButton icon="i-lucide-trash-2" aria-label="Trash" :color="color" :variant="look" reason="Choose a document to move to the Trash first" />
        <span class="text-xs text-muted">{{ look }}</span>
      </div>
    </div>`,
});

export const IconButtons: StoryObj<typeof MagiciansReasonButton> = {
  render: () => iconButtons('neutral'),
};

export const PrimaryIconButtons: StoryObj<typeof MagiciansReasonButton> = {
  render: () => iconButtons('primary'),
};
