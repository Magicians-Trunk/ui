<script setup lang="ts">
/** What a SERVICE's widget shows, drawn by the component for its kind. */
import type { Widget } from './launcher.ts';
import MagiciansWidgetChart from './MagiciansWidgetChart.vue';
import MagiciansWidgetLink from './MagiciansWidgetLink.vue';
import MagiciansWidgetList from './MagiciansWidgetList.vue';
import MagiciansWidgetStat from './MagiciansWidgetStat.vue';
import MagiciansWidgetStatus from './MagiciansWidgetStatus.vue';

defineProps<{ widget: Widget }>();
</script>

<template>
  <MagiciansWidgetStat v-if="widget.kind === 'stat'" :data="widget.data" />
  <MagiciansWidgetList v-else-if="widget.kind === 'list'" :data="widget.data" />
  <MagiciansWidgetLink v-else-if="widget.kind === 'link'" :data="widget.data" />
  <MagiciansWidgetStatus v-else-if="widget.kind === 'status'" :data="widget.data" />
  <MagiciansWidgetChart v-else :data="widget.data" />
</template>
