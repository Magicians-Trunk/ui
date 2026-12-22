<script setup lang="ts">
import { errorMessage } from '../shell/error-message.ts';
import type { ControlElement } from '@jsonforms/core';
import { DispatchRenderer, rendererProps, useJsonFormsControl } from '@jsonforms/vue';
import ControlField from './ControlField.vue';
import { noWizardQuery, wizardQueryKey } from './ask-when.ts';
import { labelFromOf, labelOf } from './label-from.ts';
import { USkeleton } from '#components';
import { computed, inject, ref, watch } from 'vue';

/**
 * A field that refers to something by its id, such as the node that a link fills in. With a value,
 * it shows the name that its `labelFrom` query answers, as text, with the id in its `title`. A
 * skeleton shows while the query runs. When the query fails or names nothing, the field shows the
 * id, and its `title` says why. With no value, it is the field's own control.
 */
const props = defineProps(rendererProps<ControlElement>());
const { control } = useJsonFormsControl(props);
const ask = inject(wizardQueryKey, noWizardQuery);
const { labelFrom, ...options } = { ...props.uischema.options };
// The renderer's tester picks only a field whose `labelFrom` has every part.
const rule = labelFromOf(labelFrom)!;
/** The field itself, in whichever control renders it without `labelFrom`. */
const field: ControlElement = { ...props.uischema, options };
const value = computed(() =>
  typeof control.value.data === 'string' && control.value.data !== ''
    ? control.value.data
    : undefined,
);
/** What the field shows for its value: its name, or why it has none. */
const named = ref<{ label?: string; why?: string }>();

/** Asks the query for the name of `id`. */
async function find(id: string) {
  try {
    const label = labelOf(await ask(rule.query, { [rule.input]: id }), rule);
    return label === undefined ? { why: 'The SERVICE did not name it' } : { label };
  } catch (error: unknown) {
    return { why: errorMessage(error) };
  }
}

let latest = 0;
watch(
  value,
  async (id) => {
    const mine = ++latest;
    named.value = undefined;
    if (id === undefined) {
      return;
    }
    const answer = await find(id);
    if (mine === latest) {
      named.value = answer;
    }
  },
  { immediate: true },
);
</script>

<template>
  <ControlField
    v-if="control.visible && value !== undefined"
    :id="control.id"
    :label="control.label"
    :description="control.description"
    :required="control.required"
    :errors="control.errors"
  >
    <USkeleton
      v-if="named === undefined"
      class="h-5 w-48"
      :aria-label="`Finding the name of ${value}`"
    />
    <p
      v-else
      :id="control.id"
      :title="named.why === undefined ? value : `${value}: ${named.why}`"
      class="break-words"
    >
      {{ named.label ?? value }}
    </p>
  </ControlField>
  <DispatchRenderer
    v-else-if="control.visible"
    :schema="schema"
    :uischema="field"
    :path="path"
    :enabled="enabled"
    :renderers="renderers"
    :cells="cells"
  />
</template>
