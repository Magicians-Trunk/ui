<script setup lang="ts">
/**
 * The ordered rows of a list node. Each row has its own bypass flag. A drag of a row's grip moves
 * it in the list, and so does Alt with Up or Down on the grip. Where the person can't change the
 * list, each grip and flag stays, `aria-disabled`, and its tooltip says why.
 */
import { UIcon } from '#components';
import { computed, inject, shallowRef } from 'vue';
import { DISABLED_LOOK } from '../utils/disabled-look.ts';
import { editorContextKey } from './editor-context.ts';
import { rowsMoved } from './network.ts';
import type { NodeRow } from './types.ts';

const props = defineProps<{
  node: string;
  rows: NodeRow[];
  /** Why the node can't be used, where it can't. */
  unavailable: string | undefined;
}>();
const editor = inject(editorContextKey)!;
const reason = computed(() => props.unavailable ?? editor.readOnly);
const ids = computed(() => props.rows.map(({ id }) => id));
/** The place of the row the person drags, while they drag one. */
const dragged = shallowRef<number>();

function move(from: number, to: number) {
  if (reason.value === undefined && to >= 0 && to < props.rows.length && to !== from) {
    editor.reorder(props.node, rowsMoved(ids.value, from, to));
  }
}

function keyed(event: KeyboardEvent, place: number) {
  if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) {
    return;
  }
  event.preventDefault();
  move(place, event.key === 'ArrowUp' ? place - 1 : place + 1);
}

function started(event: DragEvent, place: number) {
  if (reason.value !== undefined) {
    event.preventDefault();
    return;
  }
  dragged.value = place;
}

function dropped(place: number) {
  if (dragged.value !== undefined) {
    move(dragged.value, place);
  }
  dragged.value = undefined;
}
</script>

<template>
  <ol class="nodrag nowheel flex flex-col border-t border-default text-xs">
    <li
      v-for="(row, place) in props.rows"
      :key="row.id"
      class="flex items-center gap-1 px-1 py-0.5"
      :class="{ 'bg-elevated': dragged === place }"
      :draggable="reason === undefined"
      @dragstart="started($event, place)"
      @dragover.prevent
      @drop.prevent="dropped(place)"
      @dragend="dragged = undefined"
    >
      <button
        type="button"
        class="cursor-grab text-muted"
        :class="DISABLED_LOOK"
        :aria-label="`Move ${row.label}`"
        :aria-disabled="reason === undefined ? undefined : 'true'"
        :title="reason ?? 'Moves the row in the list, when dragged or with Alt and Up or Down'"
        @keydown="keyed($event, place)"
      >
        <UIcon name="i-lucide-grip-vertical" class="block size-3" />
      </button>
      <span
        class="min-w-0 flex-1 truncate"
        :class="{ 'line-through': row.bypassed }"
        :title="row.label"
      >
        {{ row.label }}
      </span>
      <button
        type="button"
        class="rounded px-1 font-bold"
        :class="[
          DISABLED_LOOK,
          row.bypassed ? 'bg-warning text-inverted' : 'bg-accented text-muted',
        ]"
        :aria-label="`Bypass ${row.label}`"
        :aria-pressed="row.bypassed"
        :aria-disabled="reason === undefined ? undefined : 'true'"
        :title="reason ?? 'Bypasses the row, so the list runs without it'"
        @click="reason === undefined && editor.bypassRow(props.node, row)"
      >
        B
      </button>
    </li>
  </ol>
</template>
