<script setup lang="ts">
/**
 * An icon toggle of a toolbar or a tab bar, as every app draws one. While it is `on` it is filled
 * in the primary colour, and while it is off it is a muted icon with a fill under the pointer. Its
 * name stays the same in both states, and its tooltip says what a click does now. The app changes
 * `on` when it hears a click. With a `reason` it is `aria-disabled`: it stays in the tab order, a
 * click does nothing, and the reason is its tooltip and its description. One that is on keeps its
 * look then, so the person still sees that it is on.
 */
import UIcon from '@nuxt/ui/components/Icon.vue';
import { ICON_DISABLED_LOOK } from '../theme/disabled-look.ts';
import { TOOL_ICON, TOOL_SHAPE } from './tool-look.ts';

const { reason = undefined } = defineProps<{
  icon: string;
  /** Its accessible name, the same while it is on and off. */
  label: string;
  /** What a click does now, as its tooltip, such as "Hides the Minimap" while it is on. */
  says: string;
  on: boolean;
  /** Why the person can't change it now, if they can't. */
  reason?: string | undefined;
}>();
const emit = defineEmits<{ click: [event: MouseEvent] }>();

const ON_LOOK =
  'bg-primary text-inverted not-aria-disabled:hover:bg-primary/75 aria-disabled:cursor-not-allowed aria-disabled:[--disabled-opacity:1]';
const OFF_LOOK = `text-muted not-aria-disabled:hover:bg-accented ${ICON_DISABLED_LOOK}`;
</script>

<template>
  <button
    type="button"
    :class="[TOOL_SHAPE, on ? ON_LOOK : OFF_LOOK]"
    :aria-label="label"
    :aria-pressed="on"
    :title="reason ?? says"
    :aria-description="reason"
    :aria-disabled="reason === undefined ? undefined : 'true'"
    @click="reason === undefined && emit('click', $event)"
  >
    <UIcon :name="icon" :class="TOOL_ICON" />
  </button>
</template>
