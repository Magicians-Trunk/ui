<script setup lang="ts">
import type { ControlElement } from '@jsonforms/core';
import { rendererProps, useJsonFormsOneOfEnumControl } from '@jsonforms/vue';
import EnumSelect from './EnumSelect.vue';
import { useFact } from './read-only.ts';
import { computed } from 'vue';

/**
 * A select of labelled `oneOf` constants. An entry marked `readOnly` is no choice: the select shows
 * it only when the form opens with it, with the entry's `description` as its tooltip.
 */
const props = defineProps(rendererProps<ControlElement>());
const { control, handleChange } = useJsonFormsOneOfEnumControl(props);
const readOnly = useFact(control);
/** Each `readOnly` entry of the `oneOf`, by its value, with its `description` as why. */
const whyShownOnly = computed(
  () =>
    new Map(
      control.value.schema
        .oneOf!.filter((entry) => 'readOnly' in entry && entry.readOnly === true)
        .map((entry) => [entry.const, entry.description]),
    ),
);
const choices = computed(() =>
  control.value.options.filter(({ value }) => !whyShownOnly.value.has(value)),
);
const shownOnly = computed(() =>
  control.value.options
    .filter(({ value }) => whyShownOnly.value.has(value))
    .map((option) => ({ ...option, why: whyShownOnly.value.get(option.value) })),
);
</script>

<template>
  <EnumSelect
    v-if="control.visible"
    :id="control.id"
    :label="control.label"
    :description="control.description"
    :required="control.required"
    :errors="control.errors"
    :enabled="control.enabled"
    :options="choices"
    :shown-only="shownOnly"
    :value="control.data"
    :read-only="readOnly"
    @change="handleChange(control.path, $event)"
  />
</template>
