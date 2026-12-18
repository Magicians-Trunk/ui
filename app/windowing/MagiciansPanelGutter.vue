<script setup lang="ts">
/**
 * The sash between two editor groups, which resizes them. A person drags it or uses the keyboard.
 * The arrow keys across it move it a step, and Home and End take it as far as it goes. Enter folds
 * the group it names, and brings it back, as WAI-ARIA's window splitter does. A double-click or the
 * = key shares the room evenly, as VS Code's Even Group Widths does. It says where it sits in its split, for a screen reader. Beside a collapsed
 * group it stays put, and says why, but Enter still brings the group back.
 */
import type { Direction } from './layout.ts';
import { keyedEdge, pressEdge, remIn } from './press.ts';
import { metrics } from './sizes.ts';
import { useTemplateRef } from 'vue';

const props = withDefaults(
  defineProps<{
    dir: Direction;
    enabled: boolean;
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

const emit = defineEmits<{ start: []; move: [delta: number]; end: []; fold: []; even: [] }>();
const sash = useTemplateRef<HTMLElement>('sash');

const along = (e: PointerEvent) => (props.dir === 'row' ? e.clientX : e.clientY);
function pressed(event: PointerEvent) {
  if (!props.enabled) {
    return;
  }
  emit('start');
  pressEdge(
    event,
    along,
    (delta) => emit('move', delta),
    () => emit('end'),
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
  emit('start');
  emit('move', delta);
  emit('end');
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
    class="bg-accented outline-primary transition-colors focus-visible:z-10 focus-visible:outline-2"
    :class="[
      enabled && 'hover:bg-primary active:bg-primary focus-visible:bg-primary',
      enabled && (dir === 'row' ? 'cursor-col-resize' : 'cursor-row-resize'),
    ]"
    :title="
      enabled
        ? `Resizes ${resizes} when dragged, or with the arrow keys. Shares the room evenly on a double-click or the ${EVEN_KEY} key`
        : held
    "
    :aria-keyshortcuts="enabled ? `Enter ${EVEN_KEY}` : 'Enter'"
    @pointerdown="pressed"
    @keydown="keyed"
    @dblclick="enabled && emit('even')"
  />
</template>
