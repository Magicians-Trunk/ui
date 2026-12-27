<script setup lang="ts">
/**
 * The search of a form with many rows, and how many of them match. Escape empties it, and goes on
 * to the editor once it is empty. A screen reader hears the count as it changes, and the row that
 * Enter takes.
 */
import { UInput } from '#components';
import { OWN_PRESS } from './press.ts';
import type { FormSearch } from './types.ts';

const props = defineProps<{
  search: FormSearch;
  /** How many rows match. */
  count: number;
  /** How many rows the form has. */
  of: number;
  /** The row that Enter takes, by its property, where it takes one. */
  next: string | undefined;
}>();
const emit = defineEmits<{
  /** The person pressed Enter in the search, to take this row. */
  take: [row: string];
}>();
const words = defineModel<string>({ required: true });

/** Empties the search, and keeps the key from the editor. */
function emptied(event: KeyboardEvent) {
  if (words.value !== '') {
    event.preventDefault();
    event.stopPropagation();
    words.value = '';
  }
}

/** Takes the row that shows marked. The Enter that ends a composed character takes none. */
function entered({ isComposing }: KeyboardEvent) {
  if (props.next !== undefined && !isComposing) {
    emit('take', props.next);
  }
}
</script>

<template>
  <div class="flex flex-col gap-0.5" data-form-search v-on="OWN_PRESS">
    <UInput
      v-model="words"
      :aria-label="props.search.label"
      icon="i-lucide-search"
      :placeholder="props.search.label"
      size="xs"
      :title="props.search.says"
      type="search"
      @keydown.enter="entered"
      @keydown.esc="emptied"
    />
    <p class="text-muted" role="status">
      {{ props.search.counted(props.count, props.of) }}
      <span v-if="props.next !== undefined && props.search.takes" class="sr-only">{{
        props.search.takes(props.next)
      }}</span>
    </p>
  </div>
</template>
