<script setup lang="ts">
/**
 * The grip that moves a box or a row of a list. By pointer, a drag carries it, and Escape takes it
 * back. By keyboard, Space or Enter lifts it, the arrow keys move it, Space or Enter puts it down,
 * and Escape takes it back. A screen reader's press lifts it and puts it down too. It goes back as
 * the focus moves, as the grip leaves the page, and as a reason comes why it can't move. A grip that
 * can't move anything stays, `aria-disabled`, with why in its tooltip.
 */
import { UIcon } from '#components';
import type { XYPosition } from '@vue-flow/core';
import { onBeforeUnmount, watch } from 'vue';
import { DISABLED_LOOK } from '../theme/disabled-look.ts';
import { followPress } from '../windowing/follow-press.ts';

const props = defineProps<{
  /** What the grip moves, by its name. */
  label: string;
  /** Whether the person carries it now. */
  carried: boolean;
  /** Why the person can't move it, where they can't. */
  reason: string | undefined;
}>();
const emit = defineEmits<{
  /** Lifts it, with the pointer at a point of the page, or with the keys. */
  lift: [at?: XYPosition];
  /** Carries it along with the pointer. */
  carry: [at: XYPosition];
  /** Moves it to the next place, or to the one before. */
  step: [by: 1 | -1];
  drop: [];
  /** Takes it back, for a reason where there is one. */
  back: [why?: string];
}>();

function pressed(event: PointerEvent) {
  if (props.reason !== undefined || props.carried) {
    return;
  }
  const from = { x: event.clientX, y: event.clientY };
  followPress(event, {
    start(at) {
      emit('lift', from);
      emit('carry', at);
    },
    move: (at) => emit('carry', at),
    drop: () => emit('drop'),
    cancel: () => emit('back'),
  });
}

/** The way that each arrow key goes through the places. */
const STEPS: Record<string, 1 | -1> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
};

/** Lifts it, or puts it down where the person carries it. */
function toggle() {
  if (props.carried) {
    emit('drop');
  } else if (props.reason === undefined) {
    emit('lift');
  }
}

/** Does what a key does, and says whether the grip takes the key. A key held down counts once. */
function takes({ key, repeat }: KeyboardEvent): boolean {
  if (key === ' ' || key === 'Enter') {
    if (!repeat) {
      toggle();
    }
    return true;
  }
  if (!props.carried) {
    return false;
  }
  const by = STEPS[key];
  if (by !== undefined) {
    emit('step', by);
  } else if (key === 'Escape') {
    emit('back');
  }
  return by !== undefined || key === 'Escape';
}
function keyed(event: KeyboardEvent) {
  if (takes(event)) {
    event.preventDefault();
    event.stopPropagation();
  }
}

/** Takes a press that no pointer made, as a screen reader sends it. The keys make no click here. */
function clicked({ detail }: MouseEvent) {
  if (detail === 0) {
    toggle();
  }
}

function takeBack(why?: string) {
  if (props.carried) {
    emit('back', why);
  }
}
watch(
  () => props.reason,
  (reason) => reason !== undefined && takeBack(reason),
);
onBeforeUnmount(() => takeBack());
</script>

<template>
  <button
    type="button"
    class="nopan nodrag pointer-events-auto flex shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-muted hover:bg-accented hover:text-default aria-pressed:cursor-grabbing aria-pressed:text-default"
    :class="DISABLED_LOOK"
    :aria-label="`Move ${props.label}`"
    :aria-pressed="props.carried"
    :aria-disabled="props.reason === undefined ? undefined : 'true'"
    :title="
      props.reason ??
      'Moves it when dragged. Space lifts it, the arrow keys move it, and Space puts it down'
    "
    data-grip
    @pointerdown="pressed"
    @keydown="keyed"
    @keyup.space.prevent
    @click="clicked"
    @blur="takeBack()"
  >
    <UIcon name="i-lucide-grip-vertical" class="block size-[1em]" />
  </button>
</template>
