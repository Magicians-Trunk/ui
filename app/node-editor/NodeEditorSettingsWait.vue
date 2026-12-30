<script setup lang="ts">
/** The place of a form of settings that loads apart: a skeleton until it has loaded, or why it can't. */
import USkeleton from '@nuxt/ui/components/Skeleton.vue';

const props = defineProps<{
  /** Why the form did not load, where it didn't. */
  error?: Error;
}>();
</script>

<template>
  <p v-if="props.error" role="alert" class="px-2 py-1.5 text-xs text-error">
    The settings failed to load: {{ props.error.message }}
  </p>
  <div v-else role="status" aria-label="Loading the settings" class="px-2 py-1.5">
    <USkeleton class="h-6 w-full" />
  </div>
</template>
