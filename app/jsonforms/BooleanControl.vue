<script setup lang="ts">
import ControlField from './ControlField.vue';
import FactLine from './FactLine.vue';
import { useFact } from './read-only.ts';
import type { ControlElement } from '@jsonforms/core';
import { rendererProps, useJsonFormsControl } from '@jsonforms/vue';
import { useLockedReason } from './locked.ts';
import { describedBy, useNativeControls } from './native.ts';
import MagiciansNativeCheckbox from '../native-controls/MagiciansNativeCheckbox.vue';
import { USwitch } from '#components';

/**
 * A switch. Its tooltip is the field's `description`, or why it is disabled. A read-only one is a
 * fact: Yes or No.
 */
const props = defineProps(rendererProps<ControlElement>());
const { control, handleChange } = useJsonFormsControl(props);
const readOnly = useFact(control);
const native = useNativeControls();
const locked = useLockedReason(() => control.value.enabled);
</script>

<template>
  <FactLine
    v-if="control.visible && readOnly"
    :id="control.id"
    :label="control.label"
    :text="control.data === true ? 'Yes' : 'No'"
    :errors="control.errors"
  />
  <ControlField
    v-else-if="control.visible"
    :id="control.id"
    :label="control.label"
    :description="control.description"
    :required="control.required"
    :errors="control.errors"
  >
    <MagiciansNativeCheckbox
      v-if="native"
      :id="control.id"
      :aria-describedby="describedBy(control.id)"
      :aria-required="control.required"
      :model-value="control.data === true"
      :reason="locked"
      switch
      :title="control.description"
      @update:model-value="handleChange(control.path, $event)"
    />
    <USwitch
      v-else
      :id="control.id"
      :model-value="control.data === true"
      :disabled="!control.enabled"
      :title="locked ?? control.description"
      @update:model-value="handleChange(control.path, $event)"
    />
  </ControlField>
</template>
