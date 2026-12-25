<script setup lang="ts">
/**
 * The marks on a card of a catalog: where the work comes from, then what it includes. The words
 * carry the meaning, in the page's own text colour, so they read on the tint in both themes.
 */
import { UBadge, UIcon } from '#components';
import type { CatalogItem } from './launcher.ts';

defineProps<Pick<CatalogItem, 'source' | 'payments' | 'ai'>>();
</script>

<template>
  <ul class="mt-2 flex flex-wrap gap-1" aria-label="Marks">
    <li class="flex">
      <UBadge color="neutral" variant="outline" class="text-default">
        {{ source === 'ours' ? 'Our Package' : 'Open Source Package' }}
      </UBadge>
    </li>
    <li v-if="payments" class="flex">
      <UBadge color="info" variant="subtle" class="text-default">
        <UIcon name="i-lucide-credit-card" class="size-3.5 shrink-0" />
        Includes Payments
      </UBadge>
    </li>
    <li v-if="ai" class="flex">
      <UBadge color="info" variant="subtle" class="text-default">
        <UIcon name="i-lucide-sparkles" class="size-3.5 shrink-0" />
        Includes AI Features
      </UBadge>
    </li>
  </ul>
</template>
