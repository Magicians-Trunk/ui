<script setup lang="ts">
import type { StatusData } from './launcher.ts';
import { UBadge } from '#components';
import { computed } from 'vue';

/** A `status` widget: ok, warning, error or unknown, with an optional message. */
const props = defineProps<{ data: StatusData }>();

/**
 * A widget's health in the person's words. Its own map, not the shared state words: there `error`
 * means a SERVICE doesn't answer, while here it is what the widget itself reads.
 */
const words = {
  ok: { label: 'OK', color: 'success' },
  warning: { label: 'Warning', color: 'warning' },
  error: { label: 'Error', color: 'error' },
  unknown: { label: 'Not known', color: 'neutral' },
} as const;
const word = computed(() => words[props.data.state]);
</script>

<template>
  <div class="flex items-center gap-2">
    <UBadge :color="word.color" variant="subtle">{{ word.label }}</UBadge>
    <span v-if="data.message" class="text-sm text-muted">{{ data.message }}</span>
  </div>
</template>
