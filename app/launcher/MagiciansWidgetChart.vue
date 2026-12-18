<script setup lang="ts">
import { VisAxis, VisGroupedBar, VisLine, VisXYContainer } from '@unovis/vue';
import type { ChartData } from './launcher.ts';
import { ClientOnly } from '#components';
import { computed } from 'vue';

/** A `chart` widget: line or bars, one per series, over x values in the order they first appear. */
const props = defineProps<{ data: ChartData }>();

const labels = computed(() => [
  ...new Set(props.data.series.flatMap((series) => series.points.map((point) => String(point.x)))),
]);
const rows = computed(() =>
  labels.value.map((label, index) => {
    const row: Record<string, number> = { index };
    for (const series of props.data.series) {
      const point = series.points.find((candidate) => String(candidate.x) === label);
      if (point) {
        row[series.name] = point.y;
      }
    }
    return row;
  }),
);
const y = computed(() =>
  props.data.series.map((series) => (row: Record<string, number>) => row[series.name]!),
);
const x = (row: Record<string, number>) => row.index!;
const tick = (index: number) => labels.value[index] ?? '';
</script>

<template>
  <div>
    <!-- Unovis draws in the browser. The server keeps its place, so the page does not jump. -->
    <ClientOnly>
      <template #fallback>
        <div class="h-40" aria-hidden="true" />
      </template>
      <VisXYContainer :data="rows" :height="160">
        <VisLine v-if="data.type === 'line'" :x="x" :y="y" />
        <VisGroupedBar v-else :x="x" :y="y" />
        <VisAxis type="x" :tick-format="tick" :num-ticks="labels.length" />
        <VisAxis type="y" />
      </VisXYContainer>
    </ClientOnly>
    <ul class="mt-2 flex flex-wrap gap-3 text-xs text-muted">
      <li v-for="series in data.series" :key="series.name">{{ series.name }}</li>
    </ul>
  </div>
</template>
