<script setup lang="ts">
import ControlField from './ControlField.vue';
import FactLine from './FactLine.vue';
import { MASK, useFact } from './read-only.ts';
import type { ControlElement } from '@jsonforms/core';
import { rendererProps, useJsonFormsControl } from '@jsonforms/vue';
import { useLockedReason } from './locked.ts';
import { problemsKey } from './problems.ts';
import { UFormField, UInput } from '#components';
import MagiciansReasonButton from '../tooltip/MagiciansReasonButton.vue';
import { computed, inject, onUnmounted, reactive, ref, watchEffect } from 'vue';

/**
 * Names and their values, for an object of free-form string fields (`additionalProperties`).
 * `options.secret` masks the values as the person types them. A read-only one is a fact: its pairs
 * on one line, "name = value", with secret values masked.
 *
 * A name belongs to the first row that has it. A later row with the same name shows an error, and
 * stays out of the data. The form reports that error too, so the person can't send it.
 */
const props = defineProps(rendererProps<ControlElement>());
const { control, handleChange } = useJsonFormsControl(props);
const masked = computed(() => control.value.uischema.options?.secret === true);
const locked = useLockedReason(() => control.value.enabled);
const readOnly = useFact(control);
const fact = computed(() =>
  Object.entries(control.value.data ?? {})
    .map(([name, value]) => `${name} = ${masked.value ? MASK : String(value)}`)
    .join(', '),
);

interface Row {
  id: number;
  name: string;
  value: string;
}

let nextId = 0;
const row = (name = '', value = ''): Row => ({ id: nextId++, name, value });
const start: [string, string][] = Object.entries(control.value.data ?? {});
const rows = ref<Row[]>(start.length ? start.map(([name, value]) => row(name, value)) : [row()]);

/** Why each row whose name an earlier row has can't keep it, by the row's id. */
const taken = computed(() => {
  const owners = new Map<string, number>();
  const found = new Map<number, string>();
  for (const [index, { id, name }] of rows.value.entries()) {
    const owner = owners.get(name);
    if (owner !== undefined) {
      found.set(id, `Value ${index + 1} needs another name: value ${owner} has the name ${name}`);
    } else if (name !== '') {
      owners.set(name, index + 1);
    }
  }
  return found;
});
const problems = inject(problemsKey, reactive(new Map<string, string>()));
watchEffect(() => {
  const [first] = taken.value.values();
  if (first === undefined) {
    problems.delete(control.value.path);
  } else {
    problems.set(control.value.path, first);
  }
});
onUnmounted(() => problems.delete(control.value.path));

/** The rows with a name of their own. None is unset, so a required field reports as missing. */
function send() {
  const named = rows.value.filter(({ id, name }) => name !== '' && !taken.value.has(id));
  handleChange(
    control.value.path,
    named.length ? Object.fromEntries(named.map(({ name, value }) => [name, value])) : undefined,
  );
}

function set(id: number, field: 'name' | 'value', text: string) {
  rows.value = rows.value.map((r) => (r.id === id ? { ...r, [field]: text } : r));
  send();
}

function remove(id: number) {
  rows.value = rows.value.filter((r) => r.id !== id);
  if (rows.value.length === 0) {
    rows.value = [row()];
  }
  send();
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
  >
    <div class="flex flex-col gap-2">
      <div v-for="(entry, index) in rows" :key="entry.id" class="flex items-start gap-2">
        <UFormField :error="taken.get(entry.id)" class="flex-1">
          <UInput
            :model-value="entry.name"
            :aria-label="`Name ${index + 1}`"
            placeholder="Name"
            :disabled="!control.enabled"
            class="w-full"
            @update:model-value="set(entry.id, 'name', String($event))"
          />
        </UFormField>
        <UInput
          :model-value="entry.value"
          :aria-label="`Value ${index + 1}`"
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
        @click="rows = [...rows, row()]"
      />
    </div>
  </ControlField>
</template>
