<script setup lang="ts">
/**
 * Gives the menu that it is in the mark of the tooltip group that the menu opens from
 * (`data-tooltip-group`), since a menu draws outside that part of the page. A submenu takes the
 * mark of the menu that holds its item. It draws nothing.
 */
import { getCurrentInstance, onMounted } from 'vue';

const { opener } = defineProps<{
  /** What opens the outermost menu, which a submenu's label, its item, takes the place of. */
  opener: () => Element | null;
}>();
const here = getCurrentInstance()!;

onMounted(() => {
  const menu: HTMLElement = here.proxy!.$el.parentElement.closest('[role=menu]');
  const label = document.getElementById(menu.getAttribute('aria-labelledby') ?? '');
  const from = (label ?? opener())?.closest<HTMLElement>('[data-tooltip-group]');
  if (from) {
    menu.dataset.tooltipGroup = from.dataset.tooltipGroup;
  }
});
</script>

<template><!-- Only its place in the menu counts. --></template>
