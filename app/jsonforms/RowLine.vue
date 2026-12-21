<script setup lang="ts">
/**
 * One row of a form drawn as rows: the label, the row's mark, and the control or the text beside
 * them. A switch keeps its own width, and any other control takes half the row.
 */
import type { Row } from './row.ts';
import RowMark from './RowMark.vue';

const props = defineProps<{
  row: Row;
  label: string;
  /** The id of the control that the label names, where the row has one. */
  for?: string;
}>();
</script>

<template>
  <div class="min-w-0 py-0.5 text-xs" data-row>
    <div class="flex min-h-6 items-center gap-2">
      <component
        :is="props.for === undefined ? 'span' : 'label'"
        :for="props.for"
        class="min-w-0 break-words text-muted"
        :title="props.row.says"
        >{{ props.label }}</component
      >
      <RowMark v-if="props.row.mark" :mark="props.row.mark" />
      <div
        class="ms-auto flex max-w-1/2 min-w-0 justify-end"
        :class="{ 'w-1/2 has-[[role=switch]]:w-auto': props.for !== undefined }"
      >
        <slot />
      </div>
    </div>
  </div>
</template>
