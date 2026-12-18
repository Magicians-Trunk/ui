<script setup lang="ts">
import type { Layout } from '@jsonforms/core';
import { DispatchRenderer, rendererProps, useJsonFormsCategorization } from '@jsonforms/vue';
import { useOpensOnLastStep } from './last-step.ts';
import MagiciansStepper from '../stepper/MagiciansStepper.vue';
import MagiciansReasonButton from '../tooltip/MagiciansReasonButton.vue';
import { computed, ref } from 'vue';

/**
 * A Categorization is a wizard: one step per Category, in order. The last step has no Next: the
 * wizard's own button, after the form, is what comes next. A wizard already set up opens on its
 * last step. Each step's button says as its tooltip which step it goes to, or that its step shows
 * now. Every step is open to a click, in any order.
 */
const props = defineProps(rendererProps<Layout>());
const { layout, categories } = useJsonFormsCategorization(props);
const visible = computed(() => categories.filter((category) => category.value.visible));
const step = ref(useOpensOnLastStep() ? Math.max(visible.value.length - 1, 0) : 0);
const titles = computed(() => visible.value.map((category) => category.value.label));
const current = computed(() => visible.value[step.value]?.value);
const titleOf = (index: number) => titles.value[index];
/** Each step: where a click goes, or that its step shows now. */
const steps = computed(() =>
  titles.value.map((title, index) => ({
    title,
    says: index === step.value ? `${title} is open` : `Goes to ${title}`,
  })),
);
</script>

<template>
  <div v-if="layout.visible" class="flex flex-col gap-6">
    <MagiciansStepper v-model="step" :steps="steps" />
    <DispatchRenderer
      v-if="current"
      :schema="current.schema"
      :uischema="current.uischema"
      :path="current.path"
      :enabled="current.enabled"
      :renderers="current.renderers"
      :cells="current.cells"
    />
    <div class="flex justify-between">
      <MagiciansReasonButton
        label="Back"
        :says="`Goes back to ${titleOf(step - 1)}`"
        :reason="step === 0 ? 'This is the first step' : undefined"
        color="neutral"
        variant="outline"
        @click="step--"
      />
      <MagiciansReasonButton
        v-if="step < steps.length - 1"
        label="Next"
        :says="`Goes on to ${titleOf(step + 1)}`"
        @click="step++"
      />
    </div>
  </div>
</template>
