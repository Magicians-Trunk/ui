<script setup lang="ts">
import { askReasonKey } from './ask-when.ts';
import { useNativeControls } from './native.ts';
import { valueFieldKey } from './nullable.ts';
import { rowKey } from './row.ts';
import RowLine from './RowLine.vue';
import { UFormField } from '#components';
import { computed, inject, watchEffect } from 'vue';

/**
 * The label, description, required mark and error every control shares. A field that its
 * `askWhen` query asks for explains itself with the query's reason. An unlabelled control inside
 * a field that labels it, such as a nullable field's value, is no field of its own. It hands its
 * description and errors up, and its input takes that field's label. In a form that draws the
 * system's own controls, the field draws its own label, for the control's `id`. Nuxt UI's field
 * names only Nuxt UI's inputs. The ids that `describedBy` gives describe the control. In a form
 * drawn as rows, the field is one row, and its description is its tooltip.
 */
const props = defineProps<{
  id: string;
  label: string;
  description?: string;
  required: boolean;
  errors: string;
  /** The field holds a FieldGroup, which its label names, and no one input. */
  group?: boolean;
}>();
const reason = inject(askReasonKey, undefined);
const explanation = computed(() => reason?.value ?? props.description);
const around = props.label === '' ? inject(valueFieldKey, undefined) : undefined;
const native = useNativeControls();
const row = inject(rowKey, undefined);
if (around !== undefined) {
  watchEffect(() => {
    around.value = { description: props.description, errors: props.errors };
  });
}
</script>

<template>
  <slot v-if="around !== undefined" />
  <RowLine v-else-if="row" :for="id" :row="row" :label="label">
    <slot />
  </RowLine>
  <div v-else-if="native" class="flex flex-col gap-1 text-sm">
    <label :id="`${id}-label`" :for="group ? undefined : id" class="font-medium text-default">
      {{ label }}<span v-if="required" aria-hidden="true" class="text-error"> *</span>
    </label>
    <p v-if="explanation" :id="`${id}-description`" class="text-muted">{{ explanation }}</p>
    <slot />
    <p v-if="errors" :id="`${id}-error`" class="text-error">{{ errors }}</p>
  </div>
  <UFormField
    v-else
    :name="id"
    :label="label"
    :description="explanation"
    :required="required"
    :error="errors || undefined"
  >
    <slot />
  </UFormField>
</template>
