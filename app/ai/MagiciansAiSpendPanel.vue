<script setup lang="ts">
import type { KeyBudget, SpendDay, SpendRow } from './ai-spend.ts';
import { usd } from './usd.ts';
import { USkeleton, UProgress } from '#components';
import MagiciansAiSpendDays from './MagiciansAiSpendDays.vue';
import { computed } from 'vue';

/**
 * The AI spend panel (Ai@Home Service, The Cost Dashboard): the total, what each group cost, what
 * each day cost, and each key against its budget. Budgets are the gateway's own.
 */
const props = defineProps<{
  totalUsd: number;
  rows: SpendRow[];
  budgets?: KeyBudget[];
  /** What groups `rows`, for their heading: "model", "person", ... */
  groupedBy: string;
  /** What each day cost, oldest first, drawn as bars; `loading` while the page fetches them. */
  daily?: SpendDay[] | 'loading';
}>();

/** How much of its budget a key has spent, as a percentage, or none without a budget. */
const used = (key: KeyBudget) =>
  key.budgetUsd === null || key.budgetUsd === 0
    ? undefined
    : Math.min(100, Math.round((key.spendUsd / key.budgetUsd) * 100));

/** The share of the budget spent, in percent, from which the bar shows an error. */
const errorPercent = 90;
/** The share of the budget spent, in percent, from which the bar shows a warning. */
const warningPercent = 70;

const color = (percent: number) =>
  percent >= errorPercent ? 'error' : percent >= warningPercent ? 'warning' : 'primary';

const keys = computed(() => (props.budgets ?? []).map((key) => ({ ...key, percent: used(key) })));
</script>

<template>
  <div class="flex flex-col gap-4">
    <div>
      <p class="text-sm text-muted">AI spend</p>
      <p class="text-3xl font-semibold" data-total>{{ usd(totalUsd) }}</p>
    </div>
    <div v-if="rows.length > 0">
      <p class="text-sm font-medium">By {{ groupedBy }}</p>
      <ul class="divide-y divide-default text-sm">
        <li
          v-for="row in rows"
          :key="row.name"
          class="flex items-center justify-between gap-2 py-1"
        >
          <span class="truncate" :title="row.name">{{ row.label ?? row.name }}</span>
          <span class="text-muted"
            >{{ row.calls === 1 ? '1 call' : `${row.calls} calls` }} · {{ usd(row.costUsd) }}</span
          >
        </li>
      </ul>
    </div>
    <p v-else class="text-sm text-muted">No AI calls yet.</p>
    <figure v-if="daily !== undefined" class="flex flex-col gap-1" data-daily>
      <figcaption class="text-sm font-medium">Each day</figcaption>
      <USkeleton v-if="daily === 'loading'" class="h-24 w-full" />
      <MagiciansAiSpendDays v-else :days="daily" />
    </figure>
    <div v-if="keys.length > 0" class="flex flex-col gap-2">
      <p class="text-sm font-medium">Budgets</p>
      <div v-for="key in keys" :key="key.alias" class="flex flex-col gap-1" data-budget>
        <div class="flex items-center justify-between text-sm">
          <span>{{ key.alias }}</span>
          <span class="text-muted">
            {{ usd(key.spendUsd)
            }}{{ key.budgetUsd === null ? ', no budget' : ` of ${usd(key.budgetUsd)}` }}
          </span>
        </div>
        <UProgress
          v-if="key.percent !== undefined"
          :model-value="key.percent"
          :color="color(key.percent)"
        />
      </div>
    </div>
  </div>
</template>
