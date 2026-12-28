<script setup lang="ts">
/**
 * The fat arrow from one stage to the next, in the colour of the stage it leaves. It says that
 * everything in that stage goes on to the next. A press goes to the top of the next stage. The
 * arrow follows the middle of the view, as far as the frames beside it reach. It points right, or
 * down where the stages run from top to bottom.
 */
import { useVueFlow } from '@vue-flow/core';
import { computed, inject } from 'vue';
import { editorContextKey } from './editor-context.ts';
import type { StagedLook } from './expand.ts';
import { AXES, BROAD } from './stage-layout.ts';
import type { EditorNode } from './types.ts';

const props = defineProps<{ next: EditorNode; look: StagedLook }>();
const editor = inject(editorContextKey)!;
const { dimensions, viewport } = useVueFlow();

const runsDown = computed(() => editor.direction === 'down');
/** Where the arrow stands across its way, and how much room it takes there. */
const place = computed(() => {
  const { size, head } = props.look;
  const { length, across, breadth } = AXES[editor.direction];
  const broad = size[length] * BROAD;
  const middle = (dimensions.value[breadth] / 2 - viewport.value[across]) / viewport.value.zoom;
  const last = size[breadth] - broad;
  // Beside the frames, it stays clear of the line of their headings.
  const first = Math.min(runsDown.value ? 0 : head, last);
  const at = `${Math.max(first, Math.min(last, middle - broad / 2))}px`;
  return runsDown.value ? { left: at, width: `${broad}px` } : { top: at, height: `${broad}px` };
});
</script>

<template>
  <div
    class="relative"
    :style="{ width: `${props.look.size.width}px`, height: `${props.look.size.height}px` }"
  >
    <button
      type="button"
      class="stage-arrow pointer-events-auto absolute flex items-center justify-center rounded-2xl"
      :class="runsDown ? 'inset-y-0' : 'inset-x-0'"
      :style="{ '--stage': props.look.colour, ...place }"
      data-arrow
      :aria-label="`On to ${props.next.label}`"
      :title="`Goes to the top of ${props.next.label}`"
      @click="editor.goTo(props.next.id, $event.detail === 0)"
    >
      <svg
        :viewBox="runsDown ? '0 0 150 114' : '0 0 114 150'"
        :class="runsDown ? 'h-4/5' : 'w-4/5'"
        aria-hidden="true"
      >
        <!-- The matrix swaps the two axes of the arrow, so it points down. -->
        <path
          d="M4 47H46V10L110 75L46 140V103H4Z"
          :transform="runsDown ? 'matrix(0 1 1 0 0 0)' : undefined"
        />
      </svg>
    </button>
  </div>
</template>

<style>
.stage-arrow {
  fill: color-mix(in oklab, var(--stage) var(--stage-share), var(--ui-text-highlighted));
}
.stage-arrow:hover {
  background: color-mix(in oklab, var(--stage) 20%, transparent);
}
</style>
