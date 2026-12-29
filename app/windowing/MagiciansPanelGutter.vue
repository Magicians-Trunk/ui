<script setup lang="ts">
/**
 * The sash between two editor groups, which resizes them. A person drags it or uses the keyboard.
 * The arrow keys across it move it a step, and Home and End take it as far as it goes. Enter folds
 * the group it names, and brings it back, as WAI-ARIA's window splitter does. A double-click or the
 * = key shares the room evenly, as VS Code's Even Group Widths does. It says where it sits in its
 * split, for a screen reader. Beside a folded group, a drag opens the group where it has room to, and
 * the keys only resize the open groups on each side. Where it can do neither it stays put, and says
 * why, but Enter still brings the group back.
 */
import type { Direction } from './layout.ts';
import { keyedEdge, pressEdge } from './press.ts';
import { metrics } from './sizes.ts';
import { remIn } from '../theme/rem.ts';
import { computed, useTemplateRef } from 'vue';

const props = withDefaults(
  defineProps<{
    dir: Direction;
    /** Whether it has an open group on each side, to resize. */
    enabled: boolean;
    /** Whether a drag of it can open a folded group beside it. */
    opens?: boolean;
    /** What the edge resizes, for a screen reader, such as "Side panel width". */
    label: string;
    /** What its tooltip says it resizes, such as "the side panel". */
    resizes?: string;
    /**
     * What its tooltip says when a collapsed side keeps it from moving, such as "A folded panel beside
     * it keeps its size".
     */
    held?: string;
    /** How far along its split it sits, as a percentage. */
    share: number;
    /** The id of the panel it resizes. */
    controls?: string;
    /** How far one arrow key moves it, in rem. */
    step?: number;
  }>(),
  {
    controls: undefined,
    resizes: 'the panels',
    held: 'A collapsed panel beside it keeps its size',
    step: metrics.step,
  },
);
/** The key that shares the room evenly, as a double-click does. */
const EVEN_KEY = '=';

const emit = defineEmits<{
  /** A drag of it starts. */
  start: [];
  /** How far the drag is from its start, in pixels. */
  move: [delta: number];
  /** The drag ended, and whether it was cancelled. */
  end: [cancelled: boolean];
  /** How far a key moves it, in pixels. */
  by: [delta: number];
  fold: [];
  even: [];
}>();
const sash = useTemplateRef<HTMLElement>('sash');

/** Whether a drag of it does anything. */
const drags = computed(() => props.enabled || props.opens);
/** What its tooltip says that it does, or why it stays put. */
const says = computed(() => {
  const evens = `Shares the room evenly on a double-click or the ${EVEN_KEY} key`;
  const opening = 'Opens the folded panel beside it when dragged';
  if (props.enabled) {
    return props.opens
      ? `${opening}. Resizes ${props.resizes} with the arrow keys. ${evens}`
      : `Resizes ${props.resizes} when dragged, or with the arrow keys. ${evens}`;
  }
  return props.opens ? `${opening}. The arrow keys move it once the panel is open` : props.held;
});

const along = (e: PointerEvent) => (props.dir === 'row' ? e.clientX : e.clientY);
function pressed(event: PointerEvent) {
  if (!drags.value) {
    return;
  }
  emit('start');
  pressEdge(
    event,
    along,
    (delta) => emit('move', delta),
    (cancelled) => emit('end', cancelled),
  );
}
function keyed(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    event.preventDefault();
    emit('fold');
    return;
  }
  const bare = !event.metaKey && !event.ctrlKey && !event.altKey;
  if (event.key === EVEN_KEY && bare && props.enabled) {
    event.preventDefault();
    emit('even');
    return;
  }
  // A key's step becomes the pointer's pixels here, at the rem of the page the sash is on.
  const delta = keyedEdge(event.key, props.dir, props.step * remIn(sash.value!.ownerDocument));
  if (!props.enabled || delta === undefined) {
    return;
  }
  event.preventDefault();
  emit('by', delta);
}
</script>

<template>
  <div
    ref="sash"
    role="separator"
    :aria-label="label"
    :aria-controls="controls"
    :aria-orientation="dir === 'row' ? 'vertical' : 'horizontal'"
    :aria-valuenow="share"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-disabled="enabled ? undefined : 'true'"
    tabindex="0"
    data-panel-gutter
    class="bg-accented outline-primary transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2"
    :class="[
      drags && 'hover:bg-primary active:bg-primary focus-visible:bg-primary',
      drags && (dir === 'row' ? 'cursor-col-resize' : 'cursor-row-resize'),
    ]"
    :title="says"
    :aria-keyshortcuts="enabled ? `Enter ${EVEN_KEY}` : 'Enter'"
    @pointerdown="pressed"
    @keydown="keyed"
    @dblclick="enabled && emit('even')"
  />
</template>
