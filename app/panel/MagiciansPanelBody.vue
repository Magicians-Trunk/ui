<script setup lang="ts">
/**
 * What a panel shows under its tab, in a side bar or along the bottom of the window. Its own
 * buttons stand in one row at its top, or at its bottom where the app says so, and stay there while
 * the rest scrolls. The rest is its groups, each a MagiciansPanelSection, or its rows. The tab names the panel, so nothing here does.
 */
const { buttonsAt = 'top' } = defineProps<{
  /** The one line of a panel with nothing in it: what is missing, or what to do. */
  empty?: string | undefined;
  /** Where the row of buttons stands. */
  buttonsAt?: 'top' | 'bottom';
}>();
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col text-sm">
    <div
      v-if="$slots.buttons && buttonsAt === 'top'"
      class="flex flex-wrap items-center gap-1 px-2 pt-2"
    >
      <slot name="buttons" />
    </div>
    <div class="relative flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-2">
      <p v-if="empty" class="text-muted">{{ empty }}</p>
      <slot v-else />
    </div>
    <div
      v-if="$slots.buttons && buttonsAt === 'bottom'"
      class="flex flex-wrap items-center gap-1 px-2 pb-2"
    >
      <slot name="buttons" />
    </div>
  </div>
</template>
