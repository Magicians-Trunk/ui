<script setup lang="ts">
/**
 * The button that folds a row of a tree away, or opens it, as a chevron that points down while it
 * is open. A row with nothing in it keeps its room, so the titles line up. The tree's own keys fold
 * a row too, so the button takes no focus and a screen reader hears the row's state instead.
 */
import { UIcon } from '#components';

defineProps<{
  open: boolean;
  /** Whether the row holds anything to fold. */
  holds: boolean;
  /** What a click does, as its tooltip says. */
  says: string;
}>();
const emit = defineEmits<{ toggle: [event: MouseEvent] }>();
</script>

<template>
  <button
    type="button"
    aria-hidden="true"
    tabindex="-1"
    class="flex size-6 shrink-0 items-center justify-center rounded text-muted hover:bg-accented"
    :class="holds ? '' : 'invisible'"
    data-fold
    :title="says"
    @click="emit('toggle', $event)"
    @mousedown.prevent
  >
    <UIcon
      class="size-4 transition-transform"
      :class="open ? 'rotate-90' : ''"
      name="i-lucide-chevron-right"
    />
  </button>
</template>
