<script setup lang="ts">
import ControlField from './ControlField.vue';
import FactLine from './FactLine.vue';
import { useFact } from './read-only.ts';
import type { ControlElement } from '@jsonforms/core';
import { rendererProps, useJsonFormsControl } from '@jsonforms/vue';
import { useLocale } from '@nuxt/ui/composables';
import { useLockedReason } from './locked.ts';
import { describedBy, useNativeControls } from './native.ts';
import MagiciansNativeNumber from '../native-controls/MagiciansNativeNumber.vue';
import { UInputNumber, UButton } from '#components';
import { computed } from 'vue';
import { useAppConfig } from '#imports';

/** The step of a number field that is not an integer: a hundredth. */
const decimalStep = 0.01;

/**
 * A number field. Its tooltip is the field's `description`, or why it is disabled. Its buttons
 * say how much each one adds or takes away, and, at the schema's `maximum` or `minimum`, that the
 * field takes no higher or lower number. Nuxt UI's own buttons take no `title`, so the field
 * draws them as Nuxt UI does, with one.
 */
const props = defineProps(rendererProps<ControlElement>());
const { control, handleChange } = useJsonFormsControl(props);
const readOnly = useFact(control);
const step = computed(() => (control.value.schema.type === 'integer' ? 1 : decimalStep));
const native = useNativeControls();
const locked = useLockedReason(() => control.value.enabled);
const { icons } = useAppConfig().ui;
const { t } = useLocale();
const at = computed(() =>
  typeof control.value.data === 'number' ? control.value.data : undefined,
);
/** The increment button's tooltip. */
const raises = computed(() => {
  const { maximum } = control.value.schema;
  if (maximum !== undefined && at.value !== undefined && at.value >= maximum) {
    return `${maximum} is the highest number this field takes`;
  }
  return `Raises the number by ${step.value}`;
});
/** The decrement button's tooltip. */
const lowers = computed(() => {
  const { minimum } = control.value.schema;
  if (minimum !== undefined && at.value !== undefined && at.value <= minimum) {
    return `${minimum} is the lowest number this field takes`;
  }
  return `Lowers the number by ${step.value}`;
});
</script>

<template>
  <FactLine
    v-if="control.visible && readOnly"
    :id="control.id"
    :label="control.label"
    :text="control.data === undefined ? undefined : String(control.data)"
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
    <MagiciansNativeNumber
      v-if="native"
      :id="control.id"
      :aria-describedby="describedBy(control.id)"
      :aria-required="control.required"
      :max="control.schema.maximum"
      :min="control.schema.minimum"
      :model-value="at"
      :optional="!control.required"
      :reason="locked"
      :step="step"
      :title="control.description"
      @update:model-value="handleChange(control.path, $event)"
    />
    <UInputNumber
      v-else
      :id="control.id"
      :model-value="control.data"
      :step="step"
      :min="control.schema.minimum"
      :max="control.schema.maximum"
      :disabled="!control.enabled"
      :title="locked ?? control.description"
      class="w-full"
      @update:model-value="handleChange(control.path, $event ?? undefined)"
    >
      <template #increment>
        <UButton
          :icon="icons.plus"
          variant="link"
          :aria-label="t('inputNumber.increment')"
          :title="locked ?? raises"
        />
      </template>
      <template #decrement>
        <UButton
          :icon="icons.minus"
          variant="link"
          :aria-label="t('inputNumber.decrement')"
          :title="locked ?? lowers"
        />
      </template>
    </UInputNumber>
  </ControlField>
</template>
