<script setup lang="ts">
/**
 * The grip that moves a box or a row of a list. By pointer, a drag carries it, and Escape takes it
 * back. With no drag, the keys and the presses of `useGripKeys` move it: a press on a box puts a
 * lifted box down, and a press in its own list a lifted row. A grip that can't move anything stays,
 * `aria-disabled`, with why in its tooltip.
 */
import { UIcon } from '#components';
import type { XYPosition } from '@vue-flow/core';
import { useTemplateRef } from 'vue';
import { DISABLED_LOOK } from '../theme/disabled-look.ts';
import { followPress } from '../windowing/follow-press.ts';
import { useGripKeys } from './grip-keys.ts';

const props = defineProps<{
  /** What the grip moves, by its name. */
  label: string;
  /** Whether the person carries it now. */
  carried: boolean;
  /** Why the person can't move it, where they can't. */
  reason: string | undefined;
}>();
const emit = defineEmits<{
  /** Lifts it, with the pointer at a point of the page, or with no drag. */
  lift: [at?: XYPosition];
  /** Carries it along with the pointer. */
  carry: [at: XYPosition];
  /** Moves it to the next place, or to the one before. */
  step: [by: 1 | -1];
  drop: [];
  /** Takes it back, for a reason where there is one. */
  back: [why?: string];
}>();

const grip = useTemplateRef<HTMLElement>('grip');

/** Whether a press on the grip carries it now. A second press on it then does nothing. */
let isDragged = false;

/** Whether a press is on a box, or in the list of the row that the grip moves. */
function isPlace(target: HTMLElement) {
  const box = target.closest('[data-node]');
  const isRow = grip.value!.closest('[data-item]') !== null;
  return box !== null && (!isRow || box === grip.value!.closest('[data-node]'));
}

const { keyed, pressed, left } = useGripKeys(props, grip, {
  lift: () => emit('lift'),
  step: (by) => emit('step', by),
  drop: () => emit('drop'),
  put(target, at) {
    const puts = isPlace(target);
    if (puts) {
      emit('carry', at);
      emit('drop');
    }
    return puts;
  },
  back: (why) => emit('back', why),
});

function followed(event: PointerEvent) {
  if (props.reason !== undefined || isDragged) {
    return;
  }
  const from = { x: event.clientX, y: event.clientY };
  followPress(event, {
    start(at) {
      isDragged = true;
      emit('lift', from);
      emit('carry', at);
    },
    move: (at) => emit('carry', at),
    drop() {
      isDragged = false;
      emit('drop');
    },
    cancel() {
      isDragged = false;
      emit('back');
    },
    click: pressed,
  });
}
</script>

<template>
  <button
    ref="grip"
    type="button"
    class="nopan nodrag pointer-events-auto flex shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-muted hover:bg-accented hover:text-default aria-pressed:cursor-grabbing aria-pressed:text-default"
    :class="DISABLED_LOOK"
    :aria-label="`Move ${props.label}`"
    :aria-pressed="props.carried"
    :aria-disabled="props.reason === undefined ? undefined : 'true'"
    :title="
      props.reason ??
      'Moves it when dragged. Space or a press lifts it, and the arrow keys move it. Space or a press on a place puts it down, and Escape takes it back'
    "
    data-grip
    @pointerdown="followed"
    @keydown="keyed"
    @keyup.space.prevent
    @click="$event.detail === 0 && pressed()"
    @blur="left"
  >
    <UIcon name="i-lucide-grip-vertical" class="block size-[1em]" />
  </button>
</template>
