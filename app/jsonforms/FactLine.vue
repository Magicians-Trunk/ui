<script setup lang="ts">
import { inject } from 'vue';
import { rowKey } from './row.ts';
import RowLine from './RowLine.vue';

/**
 * A fact of a form, as one labelled line, "SERVICE: db", in place of a greyed field. `title` holds
 * the value behind the text, when the text is a label for it. A fact with no value shows
 * `missing`, or says that it is not set. In a form drawn as rows, it is a row that shows its text.
 */
defineProps<{
  id?: string;
  label: string;
  text?: string;
  title?: string;
  missing?: string;
  errors?: string;
}>();
const row = inject(rowKey, undefined);
</script>

<template>
  <RowLine v-if="row" :row="row" :label="label">
    <span :id="id" class="min-w-0 break-words" :title="row.says">{{ text ?? 'Not set' }}</span>
  </RowLine>
  <div v-else class="flex flex-col gap-1 text-sm">
    <!-- One line, so the label and the value have one space between them. -->
    <!-- prettier-ignore -->
    <p :id="id" :title="title" class="break-words"><span class="text-muted">{{ label }}:</span> <span v-if="text">{{ text }}</span><span v-else class="text-muted italic">{{ missing ?? 'Not set' }}</span></p>
    <p v-if="errors" class="text-error">{{ errors }}</p>
  </div>
</template>
