<script setup lang="ts">
/**
 * One row of a form drawn as rows: the label, the row's mark, and the control or the text beside
 * them, with the row's note under both. A switch keeps its own width, and any other control takes
 * half the row. Where a page takes a press on a text row, the label is a button that covers the row.
 * The row that Enter takes from the form's search looks as the highlighted row of a command palette.
 */
import { computed, inject } from 'vue';
import { rowPressKey } from './row.ts';
import type { Row } from './row.ts';
import RowMark from './RowMark.vue';

const props = defineProps<{
  row: Row;
  label: string;
  /** The id of the control that the label names, where the row has one. */
  for?: string;
}>();
const press = inject(rowPressKey, undefined);
const isNext = computed(
  () => props.row.presses !== undefined && press!.next() === props.row.presses,
);
</script>

<template>
  <div
    class="min-w-0 py-0.5 text-xs data-highlighted:bg-elevated/50 data-highlighted:text-highlighted"
    :class="{ 'relative rounded-sm hover:bg-elevated': props.row.presses }"
    :data-highlighted="isNext ? '' : undefined"
    data-row
  >
    <div class="flex min-h-6 items-center gap-2">
      <button
        v-if="props.row.presses"
        type="button"
        class="min-w-0 text-left break-words after:absolute after:inset-0"
        :title="props.row.says"
        @click="press!.run(props.row.presses)"
      >
        {{ props.label }}
      </button>
      <component
        v-else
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
    <p v-if="props.row.note" class="pb-0.5 break-words text-muted" data-row-note>
      {{ props.row.note }}
    </p>
  </div>
</template>
