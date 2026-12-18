<script setup lang="ts">
import type { Todo } from './launcher.ts';
import MagiciansTodoItem from './MagiciansTodoItem.vue';
import { UCard } from '#components';

/** The Launcher's to-do panel: changes that await approval, onboarding steps, asks of a person. */
defineProps<{ todos: Todo[] }>();
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="font-semibold">To-do</h2>
    </template>
    <ul v-if="todos.length" class="divide-y divide-default">
      <MagiciansTodoItem v-for="todo in todos" :key="todo.id" :todo="todo" />
    </ul>
    <p v-else class="text-sm text-muted">Nothing waits for you.</p>
  </UCard>
</template>
