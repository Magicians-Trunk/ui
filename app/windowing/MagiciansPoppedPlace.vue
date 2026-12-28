<script setup lang="ts">
/**
 * One panel's place in a window of its own. What the panel pops up, a menu or a list, pops up in
 * that window, also once the panel moves on to another window. Its icons show there too
 * (`icon-styles.ts`).
 */
import { portalTargetInjectionKey } from '@nuxt/ui/composables/usePortal';
import { computed, provide, watch } from 'vue';
import { followIconStyles } from './icon-styles.ts';

const props = defineProps<{ place: HTMLElement }>();
provide(
  portalTargetInjectionKey,
  computed(() => props.place.ownerDocument.body),
);
watch(
  () => props.place.ownerDocument,
  (page, _was, onCleanup) => onCleanup(followIconStyles(page)),
  { immediate: true },
);
</script>

<template>
  <Teleport :to="place"><slot /></Teleport>
</template>
