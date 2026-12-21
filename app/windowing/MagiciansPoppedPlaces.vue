<script setup lang="ts" generic="Pane extends string">
/**
 * The panels in windows of their own (`windowing/layout-popped.ts`). The window that popped them
 * draws each one into its place in its own window. So they show this window's state, live, with
 * nothing copied. What each draws is the app's (its slot), given the panel, its place, and where
 * it goes back to.
 */
defineProps<{
  places: readonly { pane: Pane; place: HTMLElement; back: string }[];
}>();
defineSlots<{ default?: (props: { pane: Pane; place: HTMLElement; back: string }) => unknown }>();
</script>

<template>
  <Teleport v-for="{ pane, place, back } in places" :key="pane" :to="place">
    <slot :pane="pane" :place="place" :back="back" />
  </Teleport>
</template>
