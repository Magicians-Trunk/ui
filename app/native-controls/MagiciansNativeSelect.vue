<script setup lang="ts" generic="Value extends string | number">
/**
 * The system's own select, in the theme, where the person can choose every choice. It shows the
 * value that it gets: a choice the page above does not take leaves it as it was, and a value not
 * among the choices shows the placeholder, or nothing. A value can be a number, and the select
 * tells of it as one. While it is `aria-disabled` it tells of no choice. In a field, it takes the
 * field's ID, so the field's label names it: `useFormField` is the app's own auto-import, as a
 * layer's import of `@nuxt/ui` can reach another copy of it, whose field this select never finds.
 * Its closed box has the look of Nuxt UI's select, with the same arrow, and its list is the system's.
 * Its longest choice sets its width, up to that of its place, and a width in its class goes before.
 * Its class goes to that box, and every other attribute that it gets goes to the `<select>`.
 */
import {
  SELECT_ARROW,
  SELECT_LOOK,
  SELECT_ROOM,
  SELECT_SIZES,
  SELECT_TEXT,
} from './native-look.ts';
import { computed, nextTick, useTemplateRef } from 'vue';
import UIcon from '@nuxt/ui/components/Icon.vue';
import { useFormField } from '@nuxt/ui/composables';

defineOptions({ inheritAttrs: false });
const props = withDefaults(
  defineProps<{
    items: readonly (Value | { label: string; value: Value })[];
    modelValue?: Value | undefined;
    placeholder?: string;
    size?: keyof typeof SELECT_SIZES;
    /** Whether the value shows in grey italic, as one that follows from elsewhere. */
    dimmed?: boolean;
  }>(),
  { modelValue: undefined, placeholder: '', size: 'md', dimmed: false },
);
const emit = defineEmits<{ 'update:modelValue': [value: Value] }>();
const { id } = useFormField();

const choices = computed(() =>
  props.items.map((item) =>
    typeof item === 'object' ? item : { label: String(item), value: item },
  ),
);
const held = computed(() => choices.value.find(({ value }) => value === props.modelValue));

const select = useTemplateRef('select');
/** A choice, told of unless the select is unavailable, as by the arrow keys while it is. */
async function chose() {
  const shown = select.value!;
  if (shown.getAttribute('aria-disabled') !== 'true') {
    emit(
      'update:modelValue',
      choices.value.find(({ value }) => String(value) === shown.value)!.value,
    );
  }
  await nextTick();
  shown.value = String(held.value?.value ?? '');
}
</script>

<template>
  <span :class="['relative inline-flex [:where(&)]:max-w-full [:where(&)]:min-w-0', $attrs.class]">
    <select
      :id="id"
      ref="select"
      v-bind="{ ...$attrs, class: undefined }"
      :class="[
        'peer w-full min-w-0 appearance-none truncate',
        SELECT_TEXT[dimmed ? 'dimmed' : 'usual'],
        SELECT_LOOK,
        SELECT_SIZES[size],
        SELECT_ROOM[size],
      ]"
      @change="chose"
    >
      <option v-if="!held" disabled hidden selected value="">{{ placeholder }}</option>
      <option
        v-for="{ label, value } in choices"
        :key="value"
        :selected="value === modelValue"
        :value="value"
      >
        {{ label }}
      </option>
    </select>
    <UIcon
      :class="[
        'pointer-events-none absolute inset-y-0 my-auto text-dimmed peer-aria-disabled:opacity-75',
        SELECT_ARROW[size],
      ]"
      name="i-lucide-chevron-down"
    />
  </span>
</template>
