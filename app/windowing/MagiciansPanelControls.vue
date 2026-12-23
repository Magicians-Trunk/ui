<script setup lang="ts">
/**
 * A group's own controls (`windowing/split-window.ts`), at the end of its tab bar, before its
 * collapse button (`MagiciansPanelCollapse`). In a desktop app, they hold the button that moves the
 * tab it shows into a window of its own. Where that tab can't have one, the button stays,
 * disabled, and says why.
 */
import MagiciansToolButton from '../toolbar/MagiciansToolButton.vue';
import { saysKeys } from '../toolbar/says-keys.ts';

const {
  canPopOut,
  reason = undefined,
  keys = undefined,
} = defineProps<{
  /** Whether the app gives a tab a window of its own, as a desktop app does. */
  canPopOut: boolean;
  /** Why the tab it shows can't have a window of its own, if it can't. */
  reason?: string | undefined;
  /** The keys of its command, as the app writes them, such as "⌥⌘B", which end its tooltip. */
  keys?: string | undefined;
}>();
const emit = defineEmits<{ popOut: [] }>();
</script>

<template>
  <MagiciansToolButton
    v-if="canPopOut"
    icon="i-lucide-picture-in-picture-2"
    label="Move into New Window"
    :says="saysKeys('Moves into a new window', keys)"
    :reason="reason"
    @click="emit('popOut')"
  />
</template>
