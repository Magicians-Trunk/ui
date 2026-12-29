<script setup lang="ts">
/**
 * The way back from a panel's window of its own: an icon button whose words are its tooltip, at the
 * end of the panel's first row. The page that popped the panel draws it there, as it draws the
 * panel, so it puts the panel back itself (`back`).
 */
import MagiciansToolButton from '../toolbar/MagiciansToolButton.vue';

defineProps<{
  /** What a click does, as its tooltip, such as "Puts this back in the panel it came from". */
  back: string;
}>();
const emit = defineEmits<{ back: [] }>();
</script>

<template>
  <MagiciansToolButton
    data-testid="move-back"
    icon="i-lucide-panel-right-close"
    label="Move into Main Window"
    :says="back"
    @click="emit('back')"
  />
</template>
