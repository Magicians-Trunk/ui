<script setup lang="ts">
import { errorMessage } from '../shell/error-message.ts';
import type { LabelElement } from '@jsonforms/core';
import { rendererProps, useJsonFormsLabel } from '@jsonforms/vue';
import FactLine from './FactLine.vue';
import { checksKey, noWizardQuery, wizardQueryKey } from './ask-when.ts';
import { useRootData } from './folder-browser.ts';
import { factFromOf, factOf, FILL_IN_FIRST, inputFrom, NO_FACT } from './from-query.ts';
import { USkeleton } from '#components';
import { inject, onUnmounted, reactive, ref, watch } from 'vue';

/**
 * A Label whose `factFrom` query gives a fact of the form, such as the version that a delete
 * removes: "Current version: 3". Once every field the query reads has a value, the query runs,
 * and runs again when they change. A skeleton shows meanwhile, and the wizard's button waits
 * with the option's `checking` words. When the query fails, the fact says why.
 */
const props = defineProps(rendererProps<LabelElement>());
const { label } = useJsonFormsLabel(props);
const ask = inject(wizardQueryKey, noWizardQuery);
const checks = inject(checksKey, reactive(new Map<string, string>()));
const root = useRootData();
// The renderer's tester picks only a Label whose `factFrom` has every part.
const rule = factFromOf(props.uischema.options?.factFrom)!;
const key = `${rule.query}:${label.value.text}`;

/** The fact, or why there is none. */
const found = ref<{ fact?: string; missing?: string }>({ missing: FILL_IN_FIRST });

/** Asks the query for the fact, with `input`. */
async function find(input: Record<string, unknown>) {
  try {
    const fact = factOf(await ask(rule.query, input), rule);
    return fact === undefined ? { missing: NO_FACT } : { fact };
  } catch (error: unknown) {
    return { missing: errorMessage(error) };
  }
}

let latest = 0;
watch(
  () => JSON.stringify(inputFrom(rule.from, root.value)),
  async () => {
    const mine = ++latest;
    const input = inputFrom(rule.from, root.value);
    if (input === undefined) {
      checks.delete(key);
      found.value = { missing: FILL_IN_FIRST };
      return;
    }
    checks.set(key, rule.checking);
    const answer = await find(input);
    if (mine !== latest) {
      return;
    }
    checks.delete(key);
    found.value = answer;
  },
  { immediate: true },
);
onUnmounted(() => checks.delete(key));
</script>

<template>
  <template v-if="label.visible">
    <USkeleton v-if="checks.has(key)" class="h-5 w-48" :aria-label="rule.checking" />
    <FactLine v-else :label="label.text" :text="found.fact" :missing="found.missing" />
  </template>
</template>
