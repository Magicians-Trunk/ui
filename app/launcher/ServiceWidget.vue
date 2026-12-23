<script setup lang="ts">
/**
 * The widget of a SERVICE, as a part of the SERVICE's own card: its title and its body. It has a
 * link of its own only where that leads somewhere else than the dashboard, which the card opens.
 */
import { computed } from 'vue';
import { UButton } from '#components';
import type { Widget } from './launcher.ts';
import { safeLink, UNSAFE_LINK } from './links.ts';
import WidgetBody from './WidgetBody.vue';

const props = defineProps<{ widget: Widget; dashboard: string | undefined }>();
const link = computed(() => safeLink(props.widget.link));
</script>

<template>
  <section class="mt-4 border-t border-default pt-3">
    <div class="mb-2 flex items-center justify-between gap-2">
      <h4 class="min-w-0 text-sm font-medium wrap-break-word">{{ widget.title }}</h4>
      <UButton
        v-if="widget.link !== undefined && widget.link !== dashboard"
        :to="link"
        :aria-disabled="link ? undefined : 'true'"
        external
        color="neutral"
        variant="ghost"
        size="xs"
        icon="i-lucide-external-link"
        :aria-label="`Open ${widget.title}`"
        :title="link ? `Opens ${link}` : UNSAFE_LINK"
      />
    </div>
    <WidgetBody :widget="widget" />
  </section>
</template>
