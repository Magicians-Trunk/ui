<script setup lang="ts">
import type { ControlElement } from '@jsonforms/core';
import { rendererProps, useJsonFormsEnumControl } from '@jsonforms/vue';
import EnumSelect from './EnumSelect.vue';
import { useFact } from './read-only.ts';

const props = defineProps(rendererProps<ControlElement>());
const { control, handleChange } = useJsonFormsEnumControl(props);
const readOnly = useFact(control);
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
    :options="control.options"
    :value="control.data"
    :read-only="readOnly"
    @change="handleChange(control.path, $event)"
  />
</template>
