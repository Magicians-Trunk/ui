<script setup lang="ts">
/**
 * The one button that collapses an editor group to its strip, at the end of its tab bar
 * (`MagiciansPanelTabs`) or a place's title row. Where the group is the last thing open in the
 * window, it stays, disabled, and says why (`FOLD_REFUSED`).
 */
import UIcon from '@nuxt/ui/components/Icon.vue';
import { ICON_DISABLED_LOOK } from '../utils/disabled-look.ts';
import { FOLD_REFUSED } from '../windowing/layout-fold.ts';

const { canCollapse } = defineProps<{
  /** Whether something else in the window stays open to take the group's room. */
  canCollapse: boolean;
}>();
const emit = defineEmits<{ collapse: [] }>();
</script>

<template>
  <button
    type="button"
    class="block rounded p-1 not-aria-disabled:hover:bg-accented"
    :class="ICON_DISABLED_LOOK"
    :title="canCollapse ? 'Collapses this to a strip' : FOLD_REFUSED"
    :aria-disabled="canCollapse ? undefined : 'true'"
    aria-label="Collapse to a strip"
    @click="canCollapse && emit('collapse')"
  >
    <UIcon name="i-lucide-minimize-2" class="block size-3.5" />
  </button>
</template>
