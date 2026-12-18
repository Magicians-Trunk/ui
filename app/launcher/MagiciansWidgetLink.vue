<script setup lang="ts">
import { safeLink, UNSAFE_LINK } from './links.ts';
import type { LinkData } from './launcher.ts';
import { serviceTab } from './service-tab.ts';
import { UButton } from '#components';
import { computed } from 'vue';

/** A `link` widget: one button to somewhere, disabled if it cannot safely lead there. */
const props = defineProps<{ data: LinkData }>();
const href = computed(() => safeLink(props.data.href));
</script>

<template>
  <UButton
    :to="href"
    :aria-disabled="href ? undefined : 'true'"
    external
    :target="href && serviceTab(href)"
    :title="href ? `Opens ${href}` : UNSAFE_LINK"
    no-rel
    trailing-icon="i-lucide-external-link"
  >
    {{ data.label }}
  </UButton>
</template>
