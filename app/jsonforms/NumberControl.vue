<script setup lang="ts">
import ControlField from './ControlField.vue';
import FactLine from './FactLine.vue';
import { useFact } from './read-only.ts';
import type { ControlElement } from '@jsonforms/core';
import { rendererProps, useJsonFormsControl } from '@jsonforms/vue';
import { useLocale } from '@nuxt/ui/composables';
import { useLockedReason } from './locked.ts';
import { useRowDraft } from './row-draft.ts';
import { rowKey } from './row.ts';
import { describedBy, useNativeControls } from './native.ts';
import MagiciansNativeNumber from '../native-controls/MagiciansNativeNumber.vue';
import { DECIMAL_STEP } from './number-step.ts';
import { UInputNumber, UButton } from '#components';
import { computed, inject } from 'vue';
import { useAppConfig } from '#imports';

/**
 * A number field. Its tooltip is the field's `description`, or why it is disabled. Its buttons
 * say how much each one adds or takes away, and, at the schema's `maximum` or `minimum`, that the
 * field takes no higher or lower number. Nuxt UI's own buttons take no `title`, so the field
 * draws them as Nuxt UI does, with one. In a form drawn as rows, the field tells of its number once
 * the person enters it (see: useRowDraft).
 */
const props = defineProps(rendererProps<ControlElement>());
const { control, handleChange } = useJsonFormsControl(props);
const readOnly = useFact(control);
const step = computed(() => (control.value.schema.type === 'integer' ? 1 : DECIMAL_STEP));
const native = useNativeControls();
/** The row that the field is in, where its form draws rows. */
const row = inject(rowKey, undefined);
const locked = useLockedReason(() => control.value.enabled);
const { icons } = useAppConfig().ui;
const { t } = useLocale();
const at = computed(() =>
  typeof control.value.data === 'number' ? control.value.data : undefined,
);
const tell = (value: number | undefined) => handleChange(control.value.path, value);
const draft = useRowDraft<number | undefined>(
  { name: () => control.value.path, value: () => at.value, enabled: () => control.value.enabled },
  tell,
);
/** What a row gives its field, and what the field gives with none. */
const inRow = computed(() =>
  row === undefined
    ? { size: 'md' as const, 'onUpdate:modelValue': tell }
    : { size: 'xs' as const, 'onUpdate:modelValue': draft.typed, ...draft.listeners },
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
      :model-value="draft.shown.value"
      :optional="!control.required"
      :reason="locked"
      :step="step"
      :title="control.description"
      v-bind="inRow"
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
