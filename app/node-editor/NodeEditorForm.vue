<script setup lang="ts">
/**
 * Some rows of a box's form, which JSON Forms draws from the schema of the node's settings. It
 * shows the values that the app gives. A value that the person enters shows until the app gives new
 * settings, however long the app takes, and then the form shows the app's own.
 */
import type { ControlElement } from '@jsonforms/core';
import { computed, inject, provide, shallowRef, toRaw, watch } from 'vue';
import { isSame, rowLooksKey, rowTellKey, rowsOf, useKept } from '../jsonforms/row.ts';
import MagiciansJsonForms from '../jsonforms/MagiciansJsonForms.vue';
import { formContextKey } from './editor-context.ts';
import { OWN_PRESS } from './press.ts';
import { filled, lookOf } from './settings-form.ts';
import type { NodeSettings } from './types.ts';

const props = defineProps<{
  settings: NodeSettings;
  controls: ControlElement[];
  columns: number;
  /** Why the person can't change any of the rows, where they can't. */
  locked: string | undefined;
}>();
const emit = defineEmits<{ change: [name: string, value: unknown] }>();
const editor = inject(formContextKey)!;
const schema = computed(() => toRaw(props.settings.schema));
const uischema = useKept(() => rowsOf(props.controls, props.columns));
const given = computed(() => filled(props.settings));
/** What the form holds: the app's values, and those that the person entered since. */
const held = shallowRef(given.value);
watch(given, (now) => (held.value = now));

provide(rowLooksKey, (name, value) => {
  const look = lookOf(props.settings, editor.marked !== undefined, name, value);
  return { ...look, unavailable: props.locked ?? look.unavailable };
});

/** Tells of each value that the person changed. JSON Forms leaves out one that they emptied. */
function took(data: unknown) {
  const before = held.value;
  const now: Record<string, unknown> = Object.assign({}, data);
  const names = [...new Set([...Object.keys(before), ...Object.keys(now)])];
  const changed = names.filter((name) => !isSame(before[name], now[name]));
  if (changed.length === 0) {
    return;
  }
  held.value = now;
  for (const name of changed) {
    emit('change', name, now[name]);
  }
}
provide(rowTellKey, (name, value) => {
  held.value = { ...held.value, [name]: value };
  emit('change', name, value);
});
</script>

<template>
  <div class="min-w-0" v-on="OWN_PRESS">
    <!-- A desktop app's page forbids the code that a check of the schema needs, so the app checks. -->
    <MagiciansJsonForms
      :schema="schema"
      :uischema="uischema"
      :data="held"
      native
      validation-mode="NoValidation"
      @update:data="took"
    />
  </div>
</template>
