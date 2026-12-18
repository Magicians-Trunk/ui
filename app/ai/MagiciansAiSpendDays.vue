<script setup lang="ts">
import type { SpendDay } from './ai-spend.ts';
import { usd } from './usd.ts';
import { computed } from 'vue';

/** What AI cost each day, oldest first: a bar per day against the priciest day. */
const props = defineProps<{ days: SpendDay[] }>();

const day = (value: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
    new Date(value),
  );

const most = computed(() => Math.max(0, ...props.days.map((entry) => entry.costUsd)));
const bars = computed(() =>
  props.days.map((entry) => ({
    ...entry,
    label: `${day(entry.day)}: ${usd(entry.costUsd)}`,
    percent: most.value === 0 ? 0 : (entry.costUsd / most.value) * 100,
  })),
);
</script>

<template>
  <p v-if="bars.length === 0" class="text-sm text-muted">No AI spend to show yet.</p>
  <div v-else>
    <!-- The bars are for the eye. The table under them says the same to a screen reader. -->
    <div class="flex h-24 items-end gap-px" aria-hidden="true">
      <div
        v-for="bar in bars"
        :key="bar.day"
        class="min-w-0 flex-1 rounded-t-sm bg-primary"
        :style="{ height: `${bar.percent}%` }"
        :title="bar.label"
        data-bar
      />
    </div>
    <div class="flex justify-between text-xs text-muted" aria-hidden="true">
      <span>{{ day(bars[0]!.day) }}</span>
      <span>{{ day(bars.at(-1)!.day) }}</span>
    </div>
    <table class="sr-only">
      <caption>
        What AI cost each day
      </caption>
      <tbody>
        <tr v-for="bar in bars" :key="bar.day">
          <th scope="row">{{ day(bar.day) }}</th>
          <td>{{ usd(bar.costUsd) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
