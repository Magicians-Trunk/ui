<script setup lang="ts">
/**
 * What a panel shows under its tab, in a side bar or along the bottom of the window. Its own
 * buttons stand in one row at its top, and stay there while the rest scrolls. The rest is its
 * groups, each a MagiciansPanelSection, or its rows. The tab names the panel, so nothing here does.
 */
defineProps<{
  /** The one line of a panel with nothing in it: what is missing, or what to do. */
  empty?: string | undefined;
}>();
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col text-sm">
    <div
      v-if="$slots.buttons"
      class="flex flex-wrap items-center gap-1 px-2 pt-2"
      data-slot="panel-buttons"
    >
      <slot name="buttons" />
    </div>
    <div class="relative flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-2">
      <p v-if="empty" class="text-muted">{{ empty }}</p>
      <slot v-else />
    </div>
  </div>
</template>
