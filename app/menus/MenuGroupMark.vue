<script setup lang="ts">
/**
 * Gives the menu that it is in the mark of the tooltip group that the menu opens from
 * (`data-tooltip-group`), since a menu draws outside that part of the page. A submenu takes the
 * mark of the menu that holds its item. While a submenu shows, it also draws a long one further
 * as the person nears its end (`menu-stretches.ts`). It draws nothing itself.
 */
import { getCurrentInstance, onBeforeUnmount, onMounted } from 'vue';
import { drawsFurther } from './menu-stretches.ts';

const { opener } = defineProps<{
  /** What opens the outermost menu, which a submenu's label, its item, takes the place of. */
  opener: () => Element | null;
}>();
const here = getCurrentInstance()!;
let letGo = () => {};
onBeforeUnmount(() => letGo());

onMounted(() => {
  const menu: HTMLElement = here.proxy!.$el.parentElement.closest('[role=menu]');
  const label = document.getElementById(menu.getAttribute('aria-labelledby') ?? '');
  const from = (label ?? opener())?.closest<HTMLElement>('[data-tooltip-group]');
  if (from) {
    menu.dataset.tooltipGroup = from.dataset.tooltipGroup;
  }
  if (label) {
    letGo = drawsFurther(menu, label);
  }
});
</script>

<template><!-- Only its place in the menu counts. --></template>
