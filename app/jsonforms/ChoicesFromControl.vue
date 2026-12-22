<script setup lang="ts">
import { errorMessage } from '../shell/error-message.ts';
import type { ControlElement } from '@jsonforms/core';
import { DispatchRenderer, rendererProps, useJsonFormsControl } from '@jsonforms/vue';
import EnumSelect from './EnumSelect.vue';
import { askReasonKey, noWizardQuery, wizardQueryKey } from './ask-when.ts';
import { useRootData } from './folder-browser.ts';
import { choicesFromOf, choicesOf, inputFrom, noChoices } from './from-query.ts';
import type { Choice } from './from-query.ts';
import { useFact } from './read-only.ts';
import { USkeleton } from '#components';
import { computed, inject, provide, ref, watch } from 'vue';

/**
 * A field whose `choicesFrom` query lists what it can take, such as a PROJECT's SERVICEs. Once
 * every field the query reads has a value, the query runs, and runs again when they change. A
 * skeleton shows meanwhile, and the control drops a stale answer. The field is then a select of
 * the rows. When the query fails or lists nothing, the person types the value, and the field
 * explains why. A fact of the form, such as a value a link filled in, stays a fact.
 */
const props = defineProps(rendererProps<ControlElement>());
const { control, handleChange } = useJsonFormsControl(props);
const ask = inject(wizardQueryKey, noWizardQuery);
const root = useRootData();
const fact = useFact(control);
const { choicesFrom, ...options } = { ...props.uischema.options };
// The renderer's tester picks only a field whose `choicesFrom` has every part.
const rule = choicesFromOf(choicesFrom)!;
/** The field itself, in whichever control renders it without `choicesFrom`. */
const field: ControlElement = { ...props.uischema, options };

type Offer =
  | { state: 'typed'; why?: string }
  | { state: 'checking' }
  | { state: 'chosen'; choices: Choice[] };
const offer = ref<Offer>({ state: 'typed' });
provide(
  askReasonKey,
  computed(() => (offer.value.state === 'typed' ? offer.value.why : undefined)),
);

/** Asks the query for the choices, with `input`. */
async function offered(input: Record<string, unknown>): Promise<Offer> {
  try {
    const choices = choicesOf(await ask(rule.query, input), rule);
    return choices.length
      ? { state: 'chosen', choices }
      : { state: 'typed', why: noChoices(control.value.label) };
  } catch (error: unknown) {
    return { state: 'typed', why: errorMessage(error) };
  }
}

let latest = 0;
if (!fact.value) {
  watch(
    () => JSON.stringify(inputFrom(rule.from, root.value)),
    async () => {
      const mine = ++latest;
      const input = inputFrom(rule.from, root.value);
      if (input === undefined) {
        offer.value = { state: 'typed' };
        return;
      }
      offer.value = { state: 'checking' };
      const answer = await offered(input);
      if (mine === latest) {
        offer.value = answer;
      }
    },
    { immediate: true },
  );
}
</script>

<template>
  <template v-if="control.visible">
    <USkeleton
      v-if="offer.state === 'checking'"
      class="h-16 w-full"
      :aria-label="`Finding the choices for ${control.label}`"
    />
    <EnumSelect
      v-else-if="offer.state === 'chosen'"
      :id="control.id"
      :label="control.label"
      :description="control.description"
      :required="control.required"
      :errors="control.errors"
      :enabled="control.enabled"
      :options="offer.choices"
      :value="control.data"
      :read-only="false"
      @change="handleChange(control.path, $event)"
    />
    <DispatchRenderer
      v-else
      :schema="schema"
      :uischema="field"
      :path="path"
      :enabled="enabled"
      :renderers="renderers"
      :cells="cells"
    />
  </template>
</template>
