<script setup lang="ts">
import { safeLink, todoSchemes } from './links.ts';
import type { Todo } from './launcher.ts';
import { ULink, UBadge } from '#components';

/** One to-do: its title as a link, and the PROJECT it belongs to. */
defineProps<{ todo: Todo }>();
</script>

<template>
  <li class="flex items-center justify-between gap-2 py-2">
    <ULink
      v-if="safeLink(todo.link, todoSchemes)"
      :to="todo.link"
      external
      class="font-medium"
      :title="`Opens ${todo.link}`"
    >
      {{ todo.title }}
    </ULink>
    <span v-else class="font-medium">{{ todo.title }}</span>
    <UBadge color="neutral" variant="subtle">{{ todo.project }}</UBadge>
  </li>
</template>
