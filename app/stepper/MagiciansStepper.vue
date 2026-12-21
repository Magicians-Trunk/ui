<script setup lang="ts">
/**
 * A wizard's steps in a row, each one button with its number and its title. The model is the
 * index of the step that shows, or -1 for none. A click on any step shows it, and a click on the
 * step that shows asks for it again. Each button's tooltip, on the
 * button itself, says what a click does. The step that shows is the list's current step. A screen
 * reader hears each step's place from the list, so the number is hidden from it. A step can take
 * a colour of its own, and an icon in place of its number.
 */
import { UIcon } from '#components';
import type { MagiciansStep } from './stepper.ts';

const props = defineProps<{ steps: MagiciansStep[]; modelValue: number }>();
const emit = defineEmits<{ 'update:modelValue': [index: number] }>();

/** The circle of a step that shows or has gone by is filled. */
const circleOf = ({ colour }: MagiciansStep, index: number) => {
  if (index > props.modelValue) {
    return ['bg-elevated text-muted', { 'step-ahead': colour }];
  }
  return colour === undefined
    ? 'bg-primary text-inverted'
    : ['step-filled', { 'step-shown': index === props.modelValue }];
};

/** The colours of a step and of the one after it, which the line between them runs through. */
const coloursOf = ({ colour }: MagiciansStep, index: number) =>
  colour && { '--step': colour, '--next-step': props.steps[index + 1]?.colour ?? colour };
</script>

<template>
  <ol class="flex">
    <li
      v-for="(step, index) in props.steps"
      :key="index"
      class="relative min-w-0 flex-1"
      :style="coloursOf(step, index)"
    >
      <span
        v-if="index < props.steps.length - 1"
        aria-hidden="true"
        class="absolute start-[calc(50%+28px)] end-[calc(-50%+28px)] top-[19px] h-0.5 rounded-full"
        :class="[
          index < props.modelValue ? 'bg-primary' : 'bg-accented',
          { 'step-line': step.colour && index < props.modelValue },
        ]"
      />
      <button
        type="button"
        class="mx-auto flex max-w-full flex-col items-center gap-2.5 rounded-md text-center outline-primary/25 focus-visible:outline-3"
        :title="step.says"
        :aria-current="index === props.modelValue ? 'step' : undefined"
        @click="emit('update:modelValue', index)"
      >
        <span
          aria-hidden="true"
          class="flex size-10 shrink-0 items-center justify-center rounded-full font-semibold"
          :class="circleOf(step, index)"
        >
          <UIcon v-if="step.icon" :name="step.icon" class="size-5" />
          <template v-else>{{ index + 1 }}</template>
        </span>
        <span class="max-w-full px-1 text-sm font-medium wrap-break-word text-default">{{
          step.title
        }}</span>
      </button>
    </li>
  </ol>
</template>

<style>
/* Black on a light colour and white on a dark one, so what is in the circle reads on any. */
.step-filled {
  background: var(--step);
  color: oklch(from var(--step) clamp(0, (0.57 - l) * 1000, 1) 0 0);
}
.step-shown {
  box-shadow:
    0 0 0 0.125rem var(--ui-bg),
    0 0 0 0.25rem var(--step);
}
.step-ahead {
  box-shadow: inset 0 0 0 0.125rem var(--step);
}
.step-line {
  background: linear-gradient(to right, var(--step), var(--next-step));
}
</style>
