<script setup lang="ts">
import type { StatData } from '../types/launcher.ts';

/** A `stat` widget: one big value, with an optional unit and label. */
defineProps<{ data: StatData }>();
</script>

<template>
  <div>
    <p class="text-3xl font-semibold">
      {{ data.value
      }}<span v-if="data.unit" class="ml-1 text-base text-muted">{{ data.unit }}</span>
    </p>
    <p v-if="data.label" class="text-sm text-muted">{{ data.label }}</p>
  </div>
</template>
