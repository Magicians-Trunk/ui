<script setup lang="ts">
/**
 * One panel's place in a window of its own. What the panel pops up, a menu or a list, pops up in
 * that window, also once the panel moves on to another window.
 */
import { portalTargetInjectionKey } from '@nuxt/ui/composables/usePortal';
import { computed, provide } from 'vue';

const props = defineProps<{ place: HTMLElement }>();
provide(
  portalTargetInjectionKey,
  computed(() => props.place.ownerDocument.body),
);
</script>

<template>
  <Teleport :to="place"><slot /></Teleport>
</template>
