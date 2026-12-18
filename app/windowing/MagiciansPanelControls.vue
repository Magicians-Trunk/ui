<script setup lang="ts">
/**
 * A group's own controls (`windowing/split-window.ts`), at the end of its tab bar, before its
 * collapse button (`MagiciansPanelCollapse`). In a desktop app, they hold the button that moves the
 * tab it shows into a window of its own. Where that tab can't have one, the button stays,
 * disabled, and says why.
 */
import { UButton } from '#components';

const { reason } = defineProps<{
  /** The name of the tab the group shows, such as "History", which its button names. */
  name: string;
  /** Whether the app gives a tab a window of its own, as a desktop app does. */
  canPopOut: boolean;
  /** Why the tab it shows can't have a window of its own, if it can't. */
  reason?: string;
}>();
const emit = defineEmits<{ popOut: [] }>();
</script>

<template>
  <UButton
    v-if="canPopOut"
    :aria-label="`Move ${name} into New Window`"
    :aria-disabled="reason === undefined ? undefined : 'true'"
    color="neutral"
    icon="i-lucide-picture-in-picture-2"
    size="xs"
    :title="reason ?? 'Moves into a new window'"
    variant="ghost"
    @click="reason === undefined && emit('popOut')"
  />
</template>
