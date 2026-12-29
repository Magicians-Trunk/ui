<script setup lang="ts">
/**
 * An icon action of a toolbar or a tab bar, as every app draws one: a bare icon with a fill under
 * the pointer, and smaller than the symbol of a tab. With a `reason` it is `aria-disabled`: it
 * stays in the tab order, a click does nothing, and the reason is its tooltip and its description.
 * While it is `busy`, a wheel turns in place of its icon.
 */
import UIcon from '@nuxt/ui/components/Icon.vue';
import { ICON_DISABLED_LOOK } from '../theme/disabled-look.ts';
import { TOOL_ICON, TOOL_SHAPE } from './tool-look.ts';

const { reason = undefined, busy = false } = defineProps<{
  icon: string;
  /** Its accessible name. */
  label: string;
  /** What a click does, as its tooltip. */
  says: string;
  /** Why the person can't use it now, if they can't. */
  reason?: string | undefined;
  /** Whether its action runs now. */
  busy?: boolean;
}>();
const emit = defineEmits<{ click: [event: MouseEvent] }>();
</script>

<template>
  <button
    type="button"
    class="not-aria-disabled:hover:bg-accented"
    :class="[TOOL_SHAPE, ICON_DISABLED_LOOK]"
    :aria-label="label"
    :title="reason ?? says"
    :aria-busy="busy || undefined"
    :aria-description="reason"
    :aria-disabled="reason === undefined ? undefined : 'true'"
    @click="reason === undefined && emit('click', $event)"
  >
    <UIcon
      :name="busy ? 'i-lucide-loader-circle' : icon"
      :class="[TOOL_ICON, { 'animate-spin': busy }]"
    />
  </button>
</template>
