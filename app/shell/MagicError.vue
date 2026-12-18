<script setup lang="ts">
/** The fields of an oRPC error body (or any SERVICE error) that a person needs to read. */
import { UAlert } from '#components';

export interface MagicErrorBody {
  /** The machine code. The page never shows it, since the message says what went wrong. */
  code: string;
  message: string;
  status?: number;
  data?: unknown;
}

defineProps<{ error: MagicErrorBody }>();
</script>

<template>
  <UAlert color="error" variant="subtle" icon="i-lucide-circle-alert" :title="error.message">
    <template v-if="error.status !== undefined || error.data !== undefined" #actions>
      <details class="w-full text-xs">
        <summary class="cursor-pointer">Details</summary>
        <p v-if="error.status !== undefined" class="mt-2">Status {{ error.status }}</p>
        <pre v-if="error.data !== undefined" class="mt-2 overflow-auto">{{
          JSON.stringify(error.data, null, 2)
        }}</pre>
      </details>
    </template>
  </UAlert>
</template>
