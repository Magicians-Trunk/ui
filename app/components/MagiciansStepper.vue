<script setup lang="ts">
/**
 * A wizard's steps in a row, each one button with its number and its title. The model is the
 * index of the step that shows. A click on any step shows it. Each button's tooltip, on the
 * button itself, says what a click does. The step that shows is the list's current step. A screen
 * reader hears each step's place from the list, so the number is hidden from it.
 */
import type { MagiciansStep } from '../types/stepper.ts';

defineProps<{ steps: MagiciansStep[] }>();
const model = defineModel<number>({ required: true });

/** The circle of a step that shows or has gone by is filled. */
const circleOf = (index: number) =>
  index <= model.value ? 'bg-primary text-inverted' : 'bg-elevated text-muted';
</script>

<template>
  <ol class="flex">
    <li v-for="(step, index) in steps" :key="index" class="relative flex-1">
      <span
        v-if="index < steps.length - 1"
        aria-hidden="true"
        class="absolute start-[calc(50%+28px)] end-[calc(-50%+28px)] top-[19px] h-0.5 rounded-full"
        :class="index < model ? 'bg-primary' : 'bg-accented'"
      />
      <button
        type="button"
        class="mx-auto flex flex-col items-center gap-2.5 rounded-md text-center outline-primary/25 focus-visible:outline-3"
        :title="step.says"
        :aria-current="index === model ? 'step' : undefined"
        @click="model = index"
      >
        <span
          aria-hidden="true"
          class="flex size-10 items-center justify-center rounded-full font-semibold"
          :class="circleOf(index)"
        >
          {{ index + 1 }}
        </span>
        <span class="text-sm font-medium text-default">{{ step.title }}</span>
      </button>
    </li>
  </ol>
</template>
