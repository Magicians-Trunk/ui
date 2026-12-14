<script setup lang="ts">
import type { LabelElement } from '@jsonforms/core';
import { rendererProps, useJsonFormsLabel } from '@jsonforms/vue';

/** A Label: a line of text, or with `options.code`, text to copy as written, such as a policy. */
const props = defineProps(rendererProps<LabelElement>());
const { label } = useJsonFormsLabel(props);
</script>

<!-- One root element, so a layout's class reaches the label. -->
<template>
  <pre
    v-if="label.visible && uischema.options?.code"
    class="max-h-64 overflow-auto rounded-md bg-elevated p-3 text-xs"
  ><code>{{ label.text }}</code></pre>
  <p v-else-if="label.visible" class="text-sm text-muted">{{ label.text }}</p>
</template>
