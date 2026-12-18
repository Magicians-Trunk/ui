<script setup lang="ts">
import ControlField from './ControlField.vue';
import type { ControlElement } from '@jsonforms/core';
import { DispatchRenderer, rendererProps, useJsonFormsControl } from '@jsonforms/vue';
import { valueFieldKey, withoutNull } from './nullable.ts';
import type { ValueField } from './nullable.ts';
import { lockedReasonKey, useLockedReason } from './locked.ts';
import { useNativeControls } from './native.ts';
import MagiciansNativeCheckbox from '../native-controls/MagiciansNativeCheckbox.vue';
import { UFormField, USwitch } from '#components';
import { computed, provide, ref } from 'vue';

/**
 * A field that may be `null`: its value's own control, beside a None switch that sends `null`.
 * While None is on, the control is disabled. When the person turns None off, the field is unset.
 * The field's label names the value's input. None is a field of its own, so the label never names
 * it.
 */
const props = defineProps(rendererProps<ControlElement>());
const { control, handleChange } = useJsonFormsControl(props);
const none = computed(() => control.value.data === null);
const native = useNativeControls();
const noneTitle = computed(() =>
  none.value ? 'Give it a value instead' : 'Send no value: it clears the field',
);
/** Why the value's control is disabled while None is on. */
const NONE_ON = 'None is on: turn it off to give a value';
const locked = useLockedReason(() => control.value.enabled);
provide(
  lockedReasonKey,
  computed(() => (control.value.enabled && none.value ? NONE_ON : undefined)),
);
/**
 * The value's control, with its label here. Only its schema gets its errors, which it passes up.
 */
const value = computed(() => withoutNull(control.value.schema));
const shown = ref<ValueField>();
provide(valueFieldKey, shown);
const field: ControlElement = {
  type: 'Control',
  scope: '#',
  label: false,
  options: props.uischema.options,
};
</script>

<template>
  <ControlField
    v-if="control.visible"
    :id="control.id"
    :label="control.label"
    :description="control.description ?? shown?.description"
    :required="control.required"
    :errors="shown?.errors ?? ''"
  >
    <div class="flex items-start gap-3">
      <div class="flex-1" :title="none ? NONE_ON : undefined">
        <DispatchRenderer
          :schema="value"
          :uischema="field"
          :path="control.path"
          :enabled="control.enabled && !none"
          :renderers="renderers"
          :cells="cells"
        />
      </div>
      <MagiciansNativeCheckbox
        v-if="native"
        class="mt-2"
        label="None"
        :model-value="none"
        :reason="locked"
        switch
        :title="noneTitle"
        @update:model-value="handleChange(control.path, $event ? null : undefined)"
      />
      <UFormField v-else class="mt-2">
        <USwitch
          label="None"
          :model-value="none"
          :disabled="!control.enabled"
          :title="locked ?? noneTitle"
          @update:model-value="handleChange(control.path, $event ? null : undefined)"
        />
      </UFormField>
    </div>
  </ControlField>
</template>
