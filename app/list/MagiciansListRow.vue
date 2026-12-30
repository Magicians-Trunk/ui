<script setup lang="ts">
/**
 * A row of a list that a click chooses, such as a step of a history or a commit: Nuxt UI's button, as
 * wide as its list, with its text at its start. The current row has an edge in the primary colour. A
 * row that is a toggle, such as a style that the text has, has the one look of a toggle that is on.
 * Its focus ring is inside its edge, so the list around it never cuts it off. With a `reason` it is
 * `aria-disabled`: it stays in the tab order, a click does nothing, and the reason is its tooltip and
 * its description. Its `focus` puts the focus on it. Every attribute it gets goes to the button.
 */
import { useTemplateRef } from 'vue';
import { UButton } from '#components';
import { ROW_LOOK, ROW_ON } from './row-look.ts';

const {
  current = false,
  pressed = undefined,
  reason = undefined,
  size = 'xs',
} = defineProps<{
  /** What a click does, as its tooltip, or its name where the list can cut it. */
  says: string;
  /** Whether it is the row that the list is at. */
  current?: boolean;
  /** Whether it is on, for a row that is a toggle. */
  pressed?: boolean | undefined;
  /** Why the person can't choose it now, if they can't. */
  reason?: string | undefined;
  size?: 'xs' | 'md';
}>();
const emit = defineEmits<{ click: [event: MouseEvent] }>();

const button = useTemplateRef('button');
/** Puts the focus on the row. */
function focus() {
  const element: HTMLElement = button.value!.$el;
  element.focus();
}
defineExpose({ focus });
</script>

<template>
  <UButton
    ref="button"
    :aria-current="current ? 'true' : undefined"
    :aria-description="reason"
    :aria-disabled="reason === undefined ? undefined : 'true'"
    :aria-pressed="pressed"
    block
    :class="[ROW_LOOK, { 'ring-1 ring-primary ring-inset': current, [ROW_ON]: pressed }]"
    color="neutral"
    :size="size"
    :title="reason ?? says"
    :variant="current ? 'soft' : 'ghost'"
    @click="reason === undefined && emit('click', $event)"
  >
    <slot />
  </UButton>
</template>
