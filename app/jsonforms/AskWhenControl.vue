<script setup lang="ts">
import type { ControlElement } from '@jsonforms/core';
import { DispatchRenderer, rendererProps, useJsonFormsControl } from '@jsonforms/vue';
import { askReasonKey, checksKey, noWizardQuery, wizardQueryKey } from './ask-when.ts';
import { askWhenInput, askWhenInvalid, askWhenOf, askingOf } from './ask-when-option.ts';
import type { AskWhen, Asking } from './ask-when-option.ts';
import { useRootData } from './folder-browser.ts';
import { keptRowsKey } from './key-value-rows.ts';
import { errorMessage } from '../shell/error-message.ts';
import { USkeleton } from '#components';
import { computed, inject, onUnmounted, provide, reactive, ref, watch, watchEffect } from 'vue';

/**
 * A field that the form asks for only when its `askWhen` query says so. Once every field it reads
 * has a value, the query runs, and runs again when they change. The control drops a stale answer,
 * and shows a skeleton meanwhile. The field shows only when needed, with the query's reason or
 * its failure as its explanation. A field that the form does not ask for sends no value.
 */
const props = defineProps(rendererProps<ControlElement>());
const { control, handleChange } = useJsonFormsControl(props);
const ask = inject(wizardQueryKey, noWizardQuery);
const checks = inject(checksKey, reactive(new Map<string, string>()));
const root = useRootData();
const kept = inject(keptRowsKey, new Map());
const { askWhen, ...options } = { ...props.uischema.options };
const rule = askWhenOf(askWhen);
/** The field itself, in whichever control renders it without `askWhen`. */
const field: ControlElement = { ...props.uischema, options };
const asking = ref<Asking>(
  rule ? { state: 'not-asked' } : { state: 'asked', reason: askWhenInvalid },
);
provide(
  askReasonKey,
  computed(() => asking.value.reason),
);

let latest = 0;
async function check({ query }: AskWhen, now: Record<string, unknown> | undefined) {
  const mine = ++latest;
  if (now === undefined) {
    asking.value = { state: 'not-asked' };
    return;
  }
  asking.value = { state: 'checking' };
  const answer = await ask(query, now).then(askingOf, (error: unknown): Asking => ({
    state: 'asked',
    reason: errorMessage(error),
  }));
  if (mine === latest) {
    asking.value = answer;
  }
}
if (rule) {
  watch(
    () => JSON.stringify(askWhenInput(rule, root.value)),
    () => check(rule, askWhenInput(rule, root.value)),
    { immediate: true },
  );
  watchEffect(() => {
    if (asking.value.state === 'checking') {
      checks.set(control.value.path, rule.checking);
    } else {
      checks.delete(control.value.path);
    }
  });
  onUnmounted(() => checks.delete(control.value.path));
}
watchEffect(() => {
  if (asking.value.state !== 'not-asked') {
    return;
  }
  kept.delete(control.value.path);
  if (control.value.data !== undefined) {
    handleChange(control.value.path, undefined);
  }
});
</script>

<template>
  <div v-if="control.visible && asking.state !== 'not-asked'">
    <USkeleton
      v-if="asking.state === 'checking'"
      class="h-16 w-full"
      :aria-label="rule?.checking"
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
  </div>
</template>
