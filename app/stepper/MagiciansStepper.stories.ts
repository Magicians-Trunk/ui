import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { computed, ref, watch } from 'vue';
import MagiciansStepper from './MagiciansStepper.vue';

const meta: Meta<typeof MagiciansStepper> = {
  title: 'Forms/MagiciansStepper',
  component: MagiciansStepper,
};
export default meta;

/** Each step's tooltip says where a click goes, or that its step is open. */
export const Main: StoryObj<typeof MagiciansStepper> = {
  args: {
    modelValue: 0,
    steps: ['What to make', 'How each part looks', 'What goes in'].map((title) => ({
      title,
      says: `Goes to ${title}`,
    })),
  },
  render: (args) => ({
    components: { MagiciansStepper },
    setup() {
      const at = ref(args.modelValue);
      watch(
        () => args.modelValue,
        (now) => (at.value = now),
      );
      const steps = computed(() =>
        args.steps.map((step, index) =>
          index === at.value ? { ...step, says: `${step.title} is open` } : step,
        ),
      );
      return { at, steps };
    },
    template: '<MagiciansStepper v-model="at" :steps="steps" />',
  }),
};
