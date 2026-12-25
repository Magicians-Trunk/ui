<script setup lang="ts">
import ControlField from './ControlField.vue';
import FactLine from './FactLine.vue';
import { MASK, useFact } from './read-only.ts';
import type { ControlElement } from '@jsonforms/core';
import { rendererProps, useJsonFormsControl } from '@jsonforms/vue';
import { useLockedReason } from './locked.ts';
import { gave, keptRowsKey, rowProblems, valuesOf, withRow } from './key-value-rows.ts';
import type { Row } from './key-value-rows.ts';
import FieldGroup from './FieldGroup.vue';
import { UInput } from '#components';
import MagiciansReasonButton from '../tooltip/MagiciansReasonButton.vue';
import { computed, inject, reactive } from 'vue';

/**
 * Names and their values, for an object of free-form string fields (`additionalProperties`).
 * `options.secret` masks the values as the person types them. A read-only one is a fact: its pairs
 * on one line, "name = value", with secret values masked.
 *
 * A name belongs to the first row that has it. A later row with the same name shows an error, and
 * stays out of the data, as a value with no name does. The form keeps the rows that the person
 * changed, and reports that error too, so the person can't send it.
 */
const props = defineProps(rendererProps<ControlElement>());
const { control, handleChange } = useJsonFormsControl(props);
const masked = computed(() => control.value.uischema.options?.secret === true);
const locked = useLockedReason(() => control.value.enabled);
const isFact = useFact(control);
const fact = computed(() =>
  Object.entries(control.value.data ?? {})
    .map(([name, value]) => `${name} = ${masked.value ? MASK : String(value)}`)
    .join(', '),
);

const kept = inject(keptRowsKey, reactive(new Map<string, Row[]>()));
const given = Object.entries<string>(control.value.data ?? {});
/** The rows as the control opens: the ones the data has, or an empty one. */
const opened = given.length
  ? given.reduce<Row[]>((rows, [name, value]) => withRow(rows, name, value), [])
  : withRow([]);
if (!gave(kept.get(control.value.path) ?? [], control.value.data ?? {})) {
  kept.delete(control.value.path);
}
const rows = computed(() => kept.get(control.value.path) ?? opened);
const problems = computed(() => rowProblems(rows.value));
/** Rows that the person typed stay fields, also where a value that a link gave is a fact. */
const readOnly = computed(() => isFact.value && !kept.has(control.value.path));
/** The id of the text that says why a row stays out of the data. */
const problemId = (id: number) => `${control.value.id}-row-${id}-error`;

/** Keeps the changed rows, and gives the form their values. None is unset, as if never filled in. */
function change(changed: Row[]) {
  kept.set(control.value.path, changed);
  const values = valuesOf(changed);
  handleChange(control.value.path, Object.keys(values).length ? values : undefined);
}

function set(id: number, field: 'name' | 'value', text: string) {
  change(rows.value.map((row) => (row.id === id ? { ...row, [field]: text } : row)));
}

function remove(id: number) {
  const left = rows.value.filter((row) => row.id !== id);
  change(left.length ? left : withRow([]));
}
</script>

<template>
  <FactLine
    v-if="control.visible && readOnly"
    :id="control.id"
    :label="control.label"
    :text="fact"
    :errors="control.errors"
  />
  <ControlField
    v-else-if="control.visible"
    :id="control.id"
    :label="control.label"
    :description="control.description"
    :required="control.required"
    :errors="control.errors"
    group
  >
    <FieldGroup :id="control.id" class="flex flex-col gap-2">
      <div v-for="(entry, index) in rows" :key="entry.id" class="flex items-start gap-2">
        <div class="flex-1">
          <UInput
            :model-value="entry.name"
            :aria-label="`Name ${index + 1}`"
            :aria-invalid="problems.has(entry.id) || control.errors !== ''"
            :aria-describedby="problems.has(entry.id) ? problemId(entry.id) : undefined"
            :color="problems.has(entry.id) || control.errors ? 'error' : undefined"
            :highlight="problems.has(entry.id) || control.errors !== ''"
            placeholder="Name"
            :disabled="!control.enabled"
            class="w-full"
            @update:model-value="set(entry.id, 'name', String($event))"
          />
          <p
            v-if="problems.has(entry.id)"
            :id="problemId(entry.id)"
            class="mt-2 text-sm text-error"
          >
            {{ problems.get(entry.id) }}
          </p>
        </div>
        <UInput
          :model-value="entry.value"
          :aria-label="`Value ${index + 1}`"
          :aria-invalid="control.errors !== ''"
          :color="control.errors ? 'error' : undefined"
          :highlight="control.errors !== ''"
          :type="masked ? 'password' : 'text'"
          autocomplete="off"
          placeholder="Value"
          :disabled="!control.enabled"
          class="flex-1"
          @update:model-value="set(entry.id, 'value', String($event))"
        />
        <MagiciansReasonButton
          :aria-label="`Remove value ${index + 1}`"
          :says="`Removes value ${index + 1}`"
          :reason="locked"
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          @click="remove(entry.id)"
        />
      </div>
      <MagiciansReasonButton
        label="Add another value"
        :reason="locked"
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        size="sm"
        class="self-start"
        @click="kept.set(control.path, withRow(rows))"
      />
    </FieldGroup>
  </ControlField>
</template>
