<script setup lang="ts">
/**
 * A wizard's steps in a row, each one button with its number and its title. The model is the
 * index of the step that shows, or -1 for none. A click on any step shows it, and a click on the
 * step that shows asks for it again. Each button's tooltip, on the
 * button itself, says what a click does. The step that shows is the list's current step. A screen
 * reader hears each step's place from the list, so the number is hidden from it. A step can take
 * a colour of its own, and an icon in place of its number. The steps share the row's width, and a
 * long word breaks where its step is too narrow for it. With `inline`, each title stands beside its
 * circle, so the steps are one row high. Where the titles don't all fit, only the step that shows
 * keeps its own in sight. The others are their circles, which a screen reader still names. Where the
 * circles don't fit either, the row scrolls sideways, and the step that shows scrolls into sight,
 * with no movement for a person who asks for less motion.
 */
import { UIcon } from '#components';
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { useOnPage } from '../windowing/on-page.ts';
import type { MagiciansStep } from './stepper.ts';

const props = defineProps<{
  steps: MagiciansStep[];
  modelValue: number;
  /** Whether each title stands beside its circle, and goes out of sight where the titles don't all fit. */
  inline?: boolean;
}>();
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

/** The colours of a step and of the ones beside it, which the lines between them run through. */
const coloursOf = ({ colour }: MagiciansStep, index: number) =>
  colour && {
    '--step': colour,
    '--next-step': props.steps[index + 1]?.colour ?? colour,
    '--last-step': props.steps[index - 1]?.colour ?? colour,
  };

/** How a step's title draws: under its circle, or beside it where the row has room for it. */
function titleLook(index: number) {
  if (!props.inline) {
    return 'max-w-full px-1 wrap-break-word';
  }
  return isRoomy.value || index === props.modelValue ? 'pe-1 whitespace-nowrap' : 'sr-only';
}

const row = useTemplateRef<HTMLElement>('row');
/** Scrolls the step that shows to the middle of the row, or as near to it as the row goes. */
function show() {
  const { children, clientWidth } = row.value!;
  const step = children[props.modelValue];
  if (props.inline && step instanceof HTMLElement) {
    row.value!.scrollTo({ left: step.offsetLeft - (clientWidth - step.offsetWidth) / 2 });
  }
}
/** Whether the row has room for every title. */
const isRoomy = ref(true);
/** Measures the row with every title in it, and then draws those that it has room for. */
async function fit() {
  isRoomy.value = true;
  await nextTick();
  if (row.value) {
    isRoomy.value = row.value.scrollWidth <= row.value.clientWidth;
    await nextTick();
  }
  if (row.value) {
    show();
  }
}
watch(() => props.modelValue, show, { flush: 'post' });
watch(
  () => props.steps,
  () => props.inline && fit(),
);
/** The row, where its size decides which titles show. */
const inlineRow = computed(() => (props.inline ? row.value : null));
useOnPage(inlineRow, (page) => {
  const sizes = new page.defaultView!.ResizeObserver(() => void fit());
  sizes.observe(row.value!);
  return () => sizes.disconnect();
});
</script>

<template>
  <!-- The scrolled row clips what is outside it, so it keeps room for the rings round a step. -->
  <ol
    ref="row"
    class="flex"
    :class="{
      'relative overflow-x-auto p-1 [scrollbar-width:thin] motion-safe:scroll-smooth': props.inline,
    }"
  >
    <li
      v-for="(step, index) in props.steps"
      :key="index"
      class="relative"
      :class="props.inline ? 'flex shrink-0 grow items-center last:grow-0' : 'min-w-0 flex-1'"
      :style="coloursOf(step, index)"
    >
      <!-- Each step draws its half of a line, since the steps can differ in width. -->
      <span
        v-if="!props.inline && index > 0"
        aria-hidden="true"
        class="absolute start-0 end-[calc(50%+28px)] top-[19px] h-0.5 rounded-e-full"
        :class="[
          index <= props.modelValue ? 'bg-primary' : 'bg-accented',
          { 'step-line-in': step.colour && index <= props.modelValue },
        ]"
        data-step-line-in
      />
      <span
        v-if="!props.inline && index < props.steps.length - 1"
        aria-hidden="true"
        class="absolute start-[calc(50%+28px)] end-0 top-[19px] h-0.5 rounded-s-full"
        :class="[
          index < props.modelValue ? 'bg-primary' : 'bg-accented',
          { 'step-line': step.colour && index < props.modelValue },
        ]"
        data-step-line-on
      />
      <button
        type="button"
        class="flex items-center rounded-md outline-offset-2 outline-primary focus-visible:outline-2"
        :class="props.inline ? 'gap-1.5' : 'mx-auto max-w-full flex-col gap-2.5 text-center'"
        :title="step.says"
        :aria-current="index === props.modelValue ? 'step' : undefined"
        @click="emit('update:modelValue', index)"
      >
        <span
          aria-hidden="true"
          class="flex shrink-0 items-center justify-center rounded-full font-semibold"
          :class="[props.inline ? 'size-6 text-xs' : 'size-10', circleOf(step, index)]"
        >
          <UIcon v-if="step.icon" :name="step.icon" :class="props.inline ? 'size-3.5' : 'size-5'" />
          <template v-else>{{ index + 1 }}</template>
        </span>
        <span class="text-sm font-medium text-default" :class="titleLook(index)">{{
          step.title
        }}</span>
      </button>
      <span
        v-if="props.inline && index < props.steps.length - 1"
        aria-hidden="true"
        class="mx-1 h-0.5 min-w-3 flex-1 rounded-full"
        :class="[
          index < props.modelValue ? 'bg-primary' : 'bg-accented',
          { 'step-line-whole': step.colour && index < props.modelValue },
        ]"
        data-step-line
      />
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
  background: linear-gradient(
    to right,
    var(--step),
    color-mix(in srgb, var(--step), var(--next-step))
  );
}
.step-line-whole {
  background: linear-gradient(to right, var(--step), var(--next-step));
}
.step-line-in {
  background: linear-gradient(
    to right,
    color-mix(in srgb, var(--last-step), var(--step)),
    var(--step)
  );
}
</style>
