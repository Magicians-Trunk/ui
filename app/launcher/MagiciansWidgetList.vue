<script setup lang="ts">
import { safeLink } from './links.ts';
import type { ListData } from './launcher.ts';
import { ULink } from '#components';

/** A `list` widget: rows of a label, an optional value and an optional link. */
defineProps<{ data: ListData }>();
</script>

<template>
  <ul class="divide-y divide-default text-sm">
    <li
      v-for="(item, index) in data.items"
      :key="index"
      class="flex items-center justify-between gap-2 py-1"
    >
      <ULink v-if="safeLink(item.href)" :to="item.href" external :title="`Opens ${item.href}`">
        {{ item.label }}
      </ULink>
      <span v-else>{{ item.label }}</span>
      <span v-if="item.value" class="text-muted">{{ item.value }}</span>
    </li>
  </ul>
</template>
