<script setup lang="ts">
/** The mark of a row: its word, with why in its tooltip. */
import type { Mark } from './row.ts';

const props = defineProps<{ mark: Mark }>();
/** The edge and the fill of each colour. The word keeps the text's own colour, so it reads. */
const LOOKS: Record<Mark['colour'], string> = {
  error: 'border-error bg-error/10',
  warning: 'border-warning bg-warning/10',
  info: 'border-info bg-info/10',
};
</script>

<template>
  <span
    class="shrink-0 rounded-full border px-1.5 text-default"
    :class="LOOKS[props.mark.colour]"
    :title="props.mark.reason"
    data-row-mark
    >{{ props.mark.label }}</span
  >
</template>
