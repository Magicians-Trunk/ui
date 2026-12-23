<script setup lang="ts">
/**
 * The one button that collapses an editor group to its strip, at the end of its tab bar
 * (`MagiciansPanelTabs`) or a place's title row. Where the group is the last thing open in the
 * window, it stays, disabled, and says why (`FOLD_REFUSED`).
 */
import MagiciansToolButton from '../toolbar/MagiciansToolButton.vue';
import { saysKeys } from '../toolbar/says-keys.ts';
import { FOLD_REFUSED } from './layout-fold.ts';

const { canCollapse, keys = undefined } = defineProps<{
  /** Whether something else in the window stays open to take the group's room. */
  canCollapse: boolean;
  /** The keys of its command, as the app writes them, such as "⌥⌘B", which end its tooltip. */
  keys?: string | undefined;
}>();
const emit = defineEmits<{ collapse: [] }>();
</script>

<template>
  <MagiciansToolButton
    icon="i-lucide-minimize-2"
    label="Collapse to a strip"
    :says="saysKeys('Collapses this to a strip', keys)"
    :reason="canCollapse ? undefined : FOLD_REFUSED"
    @click="emit('collapse')"
  />
</template>
