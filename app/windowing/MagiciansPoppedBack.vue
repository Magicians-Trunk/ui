<script setup lang="ts">
/**
 * The way back from a panel's window of its own: an icon button whose words are its tooltip, at the
 * end of the panel's first row. The page that popped the panel draws it there, as it draws the
 * panel, so it puts the panel back itself (`back`).
 */
import { UButton } from '#components';

defineProps<{
  /** Where the panel goes back to, as the tooltip names it. */
  back: string;
}>();
const emit = defineEmits<{ back: [] }>();
</script>

<template>
  <UButton
    aria-label="Move into Main Window"
    color="neutral"
    data-testid="move-back"
    icon="i-lucide-panel-right-close"
    size="xs"
    :title="`Move into Main Window: ${back}`"
    variant="ghost"
    @click="emit('back')"
  />
</template>
