<script setup lang="ts">
/**
 * The step menu of a network of stages: Everything, apart from the rest, and then the stages in a
 * row, as MagiciansStepper draws a wizard's steps. It marks the stage in the middle of the view, or
 * Everything while every stage shows. The network's own controls stand at its end.
 */
import { UIcon } from '#components';
import { computed } from 'vue';
import MagiciansStepper from '../stepper/MagiciansStepper.vue';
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
    colour,
    icon,
  })),
);
</script>

<template>
  <div class="flex shrink-0 items-start border-b border-default py-2">
    <nav class="flex min-w-0 flex-1" :aria-label="`Stages of ${props.label}`">
      <button
        type="button"
        class="mx-3 flex flex-col items-center gap-2.5 rounded-md text-center outline-primary/25 focus-visible:outline-3"
        title="Shows every stage"
        :aria-current="props.at === -1 ? 'true' : undefined"
        @click="emit('every')"
      >
        <span
          class="flex size-10 items-center justify-center rounded-lg"
          :class="props.at === -1 ? 'bg-inverted text-inverted' : 'bg-elevated text-muted'"
        >
          <UIcon name="i-lucide-layout-grid" class="size-5" />
        </span>
        <span class="text-sm font-medium text-default">Everything</span>
      </button>
      <MagiciansStepper
        class="min-w-0 flex-1 border-l border-default"
        :model-value="props.at"
        :steps="steps"
        @update:model-value="emit('go', $event)"
      />
    </nav>
    <div class="mx-3"><slot /></div>
  </div>
</template>
