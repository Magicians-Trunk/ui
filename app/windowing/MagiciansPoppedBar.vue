<script setup lang="ts">
/**
 * The top row of a panel's window of its own, for a panel with no row of its own to hold the way
 * back. It has no name, as the window's title gives it, only the Move Back icon at its end
 * (`MagiciansPoppedBack`). The rest of it drags the window.
 */
import MagiciansPoppedBack from './MagiciansPoppedBack.vue';

defineProps<{ back: string }>();
const emit = defineEmits<{ back: [] }>();
</script>

<template>
  <div
    class="window-bar flex min-h-8 shrink-0 items-center justify-end border-b border-default px-1"
    data-popped-bar
    data-testid="popped-bar"
  >
    <MagiciansPoppedBack :back="back" @back="emit('back')" />
  </div>
</template>
