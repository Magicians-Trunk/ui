<script setup lang="ts">
/**
 * How much of a field's limit its text uses, as "n / max", at a fixed `width` so it never jumps.
 * The field counts it as the form's own check does.
 */
defineProps<{ count: number; max: number; width: string }>();
</script>

<template>
  <span
    class="text-right text-xs tabular-nums"
    :class="count > max ? 'text-error' : 'text-muted'"
    :style="{ width }"
    >{{ count }} / {{ max }}</span
  >
</template>
