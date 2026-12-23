<script setup lang="ts">
/**
 * A package of a catalog, marked with where it comes from and with what it includes. The app decides
 * its state and its marks, and the card only draws them. Buttons of the app's own go in the
 * `actions` slot, in place of the card's.
 */
import CatalogMarks from './CatalogMarks.vue';
import type { CatalogItem } from './launcher.ts';
import MagiciansCatalogCard from './MagiciansCatalogCard.vue';

defineProps<CatalogItem>();
const emit = defineEmits<{ install: [] }>();
defineSlots<{ actions?: () => unknown }>();
</script>

<template>
  <MagiciansCatalogCard
    :name="name"
    :description="description"
    :status="status"
    :icon="icon ?? 'i-lucide-package'"
    :version="version"
    :action="action"
    @install="emit('install')"
  >
    <template #marks><CatalogMarks :source="source" :payments="payments" :ai="ai" /></template>
    <template v-if="$slots.actions" #actions><slot name="actions" /></template>
  </MagiciansCatalogCard>
</template>
