<script setup lang="ts">
import ControlField from './ControlField.vue';
import FactLine from './FactLine.vue';
import type { EnumOption } from '@jsonforms/core';
import { useLockedReason } from './locked.ts';
import { rowKey } from './row.ts';
import { describedBy, useNativeControls } from './native.ts';
import type { ShownOnlyOption } from './shown-only.ts';
import MagiciansNativeSelect from '../native-controls/MagiciansNativeSelect.vue';
import { USelect } from '#components';
import { computed, inject, onMounted } from 'vue';

/**
 * The select both enum controls render: plain `enum` and labelled `oneOf` constants. A read-only
 * field is a fact, not a choice: a labelled line with the chosen option's label, and the value
 * itself in its `title`. The system's own select knows each option by its place, so an option's
 * value can be of any type. Its tooltip is the field's `description`, or why it is disabled, or
 * why it shows a value that is no choice. In a form drawn as rows, a value that is no choice stays
 * as it is until the person chooses another.
 */
const props = defineProps<{
  id: string;
  label: string;
  description?: string;
  required: boolean;
  errors: string;
  enabled: boolean;
  options: EnumOption[];
  value: unknown;
  readOnly: boolean;
  /** Values the select can show but never sends, each with why in `why`. */
  shownOnly?: ShownOnlyOption[];
}>();
const emit = defineEmits<{ change: [value: unknown] }>();
/** What stands for the value while it is no choice. */
function outsideOf(): ShownOnlyOption | undefined {
  return props.readOnly ||
    props.value === undefined ||
    props.options.some(({ value }) => value === props.value)
    ? undefined
    : (props.shownOnly?.find(({ value }) => value === props.value) ?? {
        label: String(props.value),
        value: props.value,
      });
}
/** The value the form opened with, when it is no choice. */
const outside = outsideOf();
/** The row that the select is in, where its form draws rows. */
const row = inject(rowKey, undefined);
onMounted(() => {
  if (outside && !row) {
    emit('change', undefined);
  }
});
/** What the select shows read only, until the person chooses. */
const showing = computed(() => {
  if (row) {
    return outsideOf();
  }
  return props.value === undefined ? outside : undefined;
});
const locked = useLockedReason(() => props.enabled);
/** The select's tooltip. */
const says = computed(() => locked.value ?? showing.value?.why ?? props.description);
const chosen = computed(() => props.options.find((option) => option.value === props.value));
const native = useNativeControls();
const places = computed(() => props.options.map(({ label }, value) => ({ label, value })));
const chosenPlace = computed(() => {
  const at = props.options.findIndex((option) => option.value === props.value);
  return at === -1 ? undefined : at;
});
</script>

<template>
  <FactLine
    v-if="readOnly"
    :id="id"
    :label="label"
    :text="chosen?.label ?? (value === undefined ? undefined : String(value))"
    :title="String(value ?? '')"
    :errors="errors"
  />
  <ControlField
    v-else
    :id="id"
    :label="label"
    :description="description"
    :required="required"
    :errors="errors"
  >
    <MagiciansNativeSelect
      v-if="native"
      :id="id"
      :aria-describedby="describedBy(id)"
      :aria-description="locked"
      :aria-disabled="locked ? 'true' : undefined"
      :aria-required="required"
      class="w-full"
      :items="places"
      :model-value="chosenPlace"
      :placeholder="showing?.label"
      :size="row ? 'xs' : 'md'"
      :title="says"
      @update:model-value="emit('change', options[$event]!.value)"
    />
    <USelect
      v-else
      :id="id"
      :items="options"
      label-key="label"
      value-key="value"
      :model-value="value"
      :placeholder="showing?.label"
      :title="says"
      :disabled="!enabled"
      class="w-full"
      @update:model-value="emit('change', $event)"
    />
  </ControlField>
</template>
