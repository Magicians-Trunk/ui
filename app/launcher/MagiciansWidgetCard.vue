<script setup lang="ts">
import { safeLink, UNSAFE_LINK } from './links.ts';
import type { Widget } from './launcher.ts';
import WidgetBody from './WidgetBody.vue';
import { UCard, UButton } from '#components';

/** A SERVICE's widget on the home view: the title, the SERVICE's link, and the body for its kind. */
defineProps<{ widget: Widget }>();
</script>

<template>
  <UCard>
    <template #header>
      <div class="flex items-center justify-between gap-2">
        <h3 class="min-w-0 font-semibold wrap-break-word">{{ widget.title }}</h3>
        <UButton
          :to="safeLink(widget.link)"
          :aria-disabled="safeLink(widget.link) ? undefined : 'true'"
          external
          color="neutral"
          variant="ghost"
          size="xs"
          icon="i-lucide-external-link"
          aria-label="Open the SERVICE's dashboard"
          :title="safeLink(widget.link) ? `Opens the SERVICE's dashboard` : UNSAFE_LINK"
        />
      </div>
    </template>
    <WidgetBody :widget="widget" />
  </UCard>
</template>
