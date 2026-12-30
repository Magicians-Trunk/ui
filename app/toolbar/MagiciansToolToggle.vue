<script setup lang="ts">
/**
 * An icon toggle of a toolbar or a tab bar, as every app draws one. With `named`, its name shows
 * after its icon, cut to the room there is. One with no icon shows its name alone. While it is `on` it is filled
 * in the primary colour, and while it is off it is a muted icon with a fill under the pointer. Its
 * name stays the same in both states, and its tooltip says what a click does now. The app changes
 * `on` when it hears a click. With a `reason` it is `aria-disabled`: it stays in the tab order, a
 * click does nothing, and the reason is its tooltip and its description. One that is on keeps its
 * look then, so the person still sees that it is on.
 */
import UIcon from '@nuxt/ui/components/Icon.vue';
import { TOGGLE_OFF, TOGGLE_ON, TOOL_ICON, TOOL_NAMED, TOOL_SHAPE } from './tool-look.ts';

const {
  icon = undefined,
  reason = undefined,
  named = false,
} = defineProps<{
  /** Its icon, where a common symbol says what it turns on. */
  icon?: string;
  /** Its accessible name, the same while it is on and off. */
  label: string;
  /** What a click does now, as its tooltip, such as "Hides the Minimap" while it is on. */
  says: string;
  on: boolean;
  /** Whether its name shows after its icon. */
  named?: boolean;
  /** Why the person can't change it now, if they can't. */
  reason?: string | undefined;
}>();
const emit = defineEmits<{ click: [event: MouseEvent] }>();
</script>

<template>
  <button
    type="button"
    :class="[named || !icon ? TOOL_NAMED : TOOL_SHAPE, on ? TOGGLE_ON : TOGGLE_OFF]"
    :aria-label="label"
    :aria-pressed="on"
    :title="reason ?? says"
    :aria-description="reason"
    :aria-disabled="reason === undefined ? undefined : 'true'"
    @click="reason === undefined && emit('click', $event)"
  >
    <UIcon v-if="icon" :name="icon" :class="[TOOL_ICON, named && 'shrink-0']" />
    <span v-if="named || !icon" class="min-w-0 truncate text-xs" data-slot="tab-name">{{
      label
    }}</span>
  </button>
</template>
