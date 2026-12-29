<script setup lang="ts">
/**
 * The step menu of a network of stages: Everything, apart from the rest, and then the stages in a
 * row, as MagiciansStepper draws a wizard's steps, each name beside its circle. It marks the stage in the middle of the view, or
 * Everything while every stage shows. Where the names don't all fit, only the stage in the
 * middle of the view keeps its own, and the others are their circles. The network's own controls stand at its end.
 */
import { UIcon } from '#components';
import { computed } from 'vue';
import MagiciansStepper from '../stepper/MagiciansStepper.vue';
import { stageLine } from './network.ts';
import type { EditorNode } from './types.ts';

const props = defineProps<{
  /** The name of the network, as a screen reader says it of the menu. */
  label: string;
  stages: EditorNode[];
  /** The place of the stage in the middle of the view, or -1 while every stage shows. */
  at: number;
}>();
const emit = defineEmits<{
  /** Shows every stage. */
  every: [];
  /** Goes to the top of the stage at this place in the row. */
  go: [place: number];
}>();
const steps = computed(() =>
  props.stages.map(({ label, colour, icon }) => ({
    title: label,
    says: `Goes to the top of ${label}`,
    colour: colour && stageLine(colour),
    icon,
  })),
);
</script>

<template>
  <div class="flex shrink-0 items-center border-b border-default py-0.5">
    <nav class="flex min-w-0 flex-1" :aria-label="`Stages of ${props.label}`">
      <button
        type="button"
        class="mx-2 my-1 flex shrink-0 items-center gap-1.5 rounded-md pe-1 outline-offset-2 outline-primary focus-visible:outline-2"
        title="Shows every stage"
        :aria-current="props.at === -1 ? 'true' : undefined"
        @click="emit('every')"
      >
        <span
          class="flex size-6 items-center justify-center rounded-md"
          :class="props.at === -1 ? 'bg-inverted text-inverted' : 'bg-elevated text-muted'"
        >
          <UIcon name="i-lucide-layout-grid" class="size-3.5" />
        </span>
        <span class="text-sm font-medium text-default">Everything</span>
      </button>
      <MagiciansStepper
        class="min-w-0 flex-1 border-l border-default ps-2"
        :model-value="props.at"
        :steps="steps"
        inline
        @update:model-value="emit('go', $event)"
      />
    </nav>
    <div class="mx-3"><slot /></div>
  </div>
</template>
