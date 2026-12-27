<script setup lang="ts">
/**
 * Some rows of a box's form, in a room of their own. While the box is out of sight it draws none,
 * and keeps the height that they had, so nothing moves. Where what it holds changes, or a font
 * loads, it draws the rows once more to take their new height. Tab reaches the room too, which then
 * draws its rows, and gives the focus to the first of them, or on the way back to the last.
 */
import type { ControlElement } from '@jsonforms/core';
import { inject, nextTick, onMounted, shallowRef, useTemplateRef, watch } from 'vue';
import { isElement } from '../windowing/follow-press.ts';
import { useOnPage } from '../windowing/on-page.ts';
import { remIn } from '../theme/rem.ts';
import { formContextKey } from './editor-context.ts';
import NodeEditorForm from './NodeEditorForm.vue';
import type { NodeSettings } from './types.ts';

const props = defineProps<{
  /** Whether the person can't see the box. */
  away: boolean;
  /** What the rows are the settings of, where a heading or a row of a list names it. */
  label?: string;
  settings: NodeSettings;
  controls: ControlElement[];
  columns: number;
  /** Why the person can't change any of the rows, where they can't. */
  locked: string | undefined;
  /** The width of the box, which the rows wrap in. */
  width: string | undefined;
}>();
const emit = defineEmits<{ change: [name: string, value: unknown] }>();
const editor = inject(formContextKey)!;
const root = useTemplateRef<HTMLElement>('root');
/** The width of the box when the rows last measured themselves. */
let measuredAt: string | undefined;
/** The room that the rows left: their height, and whether any of them takes the focus. */
const room = shallowRef<{ height: string; stops: boolean }>();

const stops = () =>
  Array.from(
    root.value!.querySelectorAll<HTMLElement>(
      ':is(button, input, select, textarea):not(:disabled)',
    ),
  );

/** Waits for a hidden room to show, while its rows have no height to keep. */
let hidden: ResizeObserver | undefined;
function shows() {
  hidden?.disconnect();
  hidden = undefined;
}

/** Draws the rows, and takes them off again once they have their height, while the box is away. */
async function measure() {
  room.value = undefined;
  await nextTick();
  if (!props.away || root.value === null) {
    return;
  }
  measuredAt = props.width;
  const height = Number.parseFloat(getComputedStyle(root.value).height);
  if (!Number.isNaN(height)) {
    shows();
    room.value = {
      height: `${height / remIn(root.value.ownerDocument)}rem`,
      stops: stops().length > 0,
    };
  } else if (hidden === undefined) {
    // A hidden pane, or the list form in place of the network, gives the rows no height.
    hidden = new root.value.ownerDocument.defaultView!.ResizeObserver(measure);
    hidden.observe(root.value);
  }
}
onMounted(measure);
useOnPage(root, ({ fonts }) => {
  fonts.addEventListener('loadingdone', measure);
  return () => {
    shows();
    fonts.removeEventListener('loadingdone', measure);
  };
});
watch([() => props.away, () => props.settings, () => props.controls, () => editor.marked], measure);

// Zoomed out, the box hides its rows and takes another width, which their height doesn't go by.
watch(
  () => props.width,
  (width) => !editor.far && width !== measuredAt && measure(),
);

/** Draws the rows for the focus, and gives it to the one nearest to where it came from. */
async function focused({ relatedTarget }: FocusEvent) {
  const back =
    isElement(relatedTarget) &&
    (root.value!.compareDocumentPosition(relatedTarget) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  room.value = undefined;
  await nextTick();
  stops()
    .at(back ? -1 : 0)!
    .focus({ preventScroll: true });
}
</script>

<template>
  <div
    ref="root"
    :style="room && { height: room.height }"
    :role="room?.stops ? 'group' : undefined"
    :aria-label="
      room?.stops
        ? `${props.label === undefined ? 'Settings' : `${props.label}: settings`} that show on focus`
        : undefined
    "
    :tabindex="room?.stops ? 0 : undefined"
    data-rows
    @focusin.self="focused"
  >
    <NodeEditorForm
      v-if="room === undefined"
      :settings="props.settings"
      :controls="props.controls"
      :columns="props.columns"
      :locked="props.locked"
      @change="(name, value) => emit('change', name, value)"
    />
  </div>
</template>
