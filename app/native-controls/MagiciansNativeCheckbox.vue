<script setup lang="ts">
/**
 * The system's own tick box, in the theme, with its label beside it. It shows the value that it
 * gets: a tick the page above does not take leaves it as it was. While the person can't tick it,
 * it is `aria-disabled`, so the keyboard still reaches it, and a tick does nothing: given a
 * `reason`, which is then its tooltip and description, or given `aria-disabled` itself, beside its
 * tooltip. Its class goes to the label around it, and every other attribute that it gets, such as
 * its `title`, to the `<input>`.
 */
import { TICK_BOXES, TICK_LABEL_LOOK, TICK_LOOK, TICK_SIZES } from './native-look.ts';
import { computed, nextTick, useAttrs, useId, useTemplateRef } from 'vue';

defineOptions({ inheritAttrs: false });
const props = withDefaults(
  defineProps<{
    modelValue?: boolean | undefined;
    label?: string;
    /** More about the choice, under its label. */
    description?: string;
    size?: keyof typeof TICK_SIZES;
    /** Whether it turns something on and off, and a screen reader reads it out as a switch. */
    switch?: boolean;
    /** What a tick does, as its tooltip, while the person can tick it. */
    title?: string | undefined;
    /** Why the person can't tick it now, if they can't. */
    reason?: string | undefined;
  }>(),
  {
    modelValue: false,
    label: undefined,
    description: undefined,
    size: 'md',
    switch: false,
    title: undefined,
    reason: undefined,
  },
);
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>();
const attrs = useAttrs();
/** Whether the person can't tick it now: it has a reason, or got `aria-disabled`. */
const off = computed(
  () =>
    props.reason !== undefined ||
    attrs['aria-disabled'] === true ||
    attrs['aria-disabled'] === 'true',
);

const id = useId();
const box = useTemplateRef('box');
async function ticked() {
  const shown = box.value!;
  if (!off.value) {
    emit('update:modelValue', shown.checked);
  }
  await nextTick();
  shown.checked = props.modelValue;
  // A press clears the dash of a box that is partly on, also where the page above takes no tick.
  shown.indeterminate = attrs.indeterminate === true;
}
</script>

<template>
  <label :class="[TICK_LABEL_LOOK, TICK_SIZES[size], $attrs.class]">
    <input
      ref="box"
      :aria-describedby="description === undefined ? undefined : `${id}-description`"
      v-bind="{ ...$attrs, class: undefined }"
      :aria-description="reason"
      :aria-disabled="off ? 'true' : undefined"
      :checked="modelValue"
      :class="[TICK_LOOK, TICK_BOXES[size]]"
      :role="props.switch ? 'switch' : undefined"
      :title="reason ?? title"
      type="checkbox"
      @change="ticked"
    />
    <span v-if="label !== undefined">
      <span class="font-medium">{{ label }}</span>
      <span v-if="description !== undefined" :id="`${id}-description`" class="block text-muted">
        {{ description }}
      </span>
    </span>
  </label>
</template>
