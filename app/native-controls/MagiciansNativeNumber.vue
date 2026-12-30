<script setup lang="ts">
/**
 * The system's own number field, in the theme, with its label and description above it. It tells
 * of each number typed that its `min`, `max` and `step` allow. Once the person leaves it, it shows
 * the value that it gets: a number the page above does not take goes back to the one it has. An
 * `optional` one that the person empties tells of no number, so the page above can unset it. While
 * the person can't change it, it is `aria-disabled` and read only, so the keyboard still reaches
 * it, and a key typed does nothing: given a `reason`, which is then its tooltip and description, or
 * given `aria-disabled` itself, beside its tooltip. Its class goes to the label around it, and
 * every other attribute that it gets, such as its `min`, `max` and `step`, to the `<input>`.
 */
import { SELECT_LOOK, SELECT_SIZES, TICK_SIZES } from './native-look.ts';
import { computed, nextTick, useAttrs, useId, useTemplateRef } from 'vue';

defineOptions({ inheritAttrs: false });
const props = withDefaults(
  defineProps<{
    modelValue?: number | undefined;
    label?: string;
    /** More about the number, under its label. */
    description?: string;
    size?: keyof typeof SELECT_SIZES;
    /** What the number is for, as its tooltip, while the person can change it. */
    title?: string | undefined;
    /** Whether the person can leave it without a number. */
    optional?: boolean;
    /** Why the person can't change it now, if they can't. */
    reason?: string | undefined;
  }>(),
  {
    modelValue: undefined,
    label: undefined,
    description: undefined,
    size: 'md',
    title: undefined,
    optional: false,
    reason: undefined,
  },
);
const emit = defineEmits<{ 'update:modelValue': [value: number | undefined] }>();
const attrs = useAttrs();
/** Whether the person can't change it now: it has a reason, or got `aria-disabled`. */
const off = computed(
  () =>
    props.reason !== undefined ||
    attrs['aria-disabled'] === true ||
    attrs['aria-disabled'] === 'true',
);

const id = useId();
const field = useTemplateRef('field');
function typed() {
  const { value, valueAsNumber, validity } = field.value!;
  if (off.value) {
    return;
  }
  if (props.optional && value === '' && !validity.badInput) {
    emit('update:modelValue', undefined);
  } else if (validity.valid && Number.isFinite(valueAsNumber)) {
    emit('update:modelValue', valueAsNumber);
  }
}
async function left() {
  await nextTick();
  field.value!.value = props.modelValue === undefined ? '' : String(props.modelValue);
}
</script>

<template>
  <label :class="['flex flex-col gap-1', TICK_SIZES[size], $attrs.class]">
    <span v-if="label !== undefined">{{ label }}</span>
    <span v-if="description !== undefined" :id="`${id}-description`" class="text-muted">
      {{ description }}
    </span>
    <input
      ref="field"
      :aria-describedby="description === undefined ? undefined : `${id}-description`"
      v-bind="{ ...$attrs, class: undefined }"
      :aria-description="reason"
      :aria-disabled="off ? 'true' : undefined"
      :class="['w-24 text-highlighted', SELECT_LOOK, SELECT_SIZES[size]]"
      :readonly="off"
      :title="reason ?? title"
      type="number"
      :value="modelValue"
      @change="left"
      @input="typed"
    />
  </label>
</template>
