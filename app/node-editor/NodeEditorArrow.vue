<script setup lang="ts">
/**
 * The fat arrow from one stage to the next, in the colour of the stage it leaves. It says that
 * everything in that stage goes on to the next. A press goes to the top of the next stage. The
 * arrow follows the middle of the view, as far as the frames beside it reach.
 */
import { useVueFlow } from '@vue-flow/core';
import { computed, inject } from 'vue';
import { editorContextKey } from './editor-context.ts';
import type { StagedLook } from './expand.ts';
import type { EditorNode } from './types.ts';

const props = defineProps<{ next: EditorNode; look: StagedLook }>();
const editor = inject(editorContextKey)!;
const { dimensions, viewport } = useVueFlow();

/** The height of the arrow, as a share of the width of the gap it stands in. */
const TALL = 1.25;

const height = computed(() => props.look.size.width * TALL);
const top = computed(() => {
  const middle = (dimensions.value.height / 2 - viewport.value.y) / viewport.value.zoom;
  const lowest = props.look.size.height - height.value;
  return Math.max(Math.min(props.look.head, lowest), Math.min(lowest, middle - height.value / 2));
});
</script>

<template>
  <div
    class="relative"
    :style="{ width: `${props.look.size.width}px`, height: `${props.look.size.height}px` }"
  >
    <button
      type="button"
      class="stage-arrow pointer-events-auto absolute inset-x-0 flex items-center justify-center rounded-2xl"
      :style="{ '--stage': props.look.colour, top: `${top}px`, height: `${height}px` }"
      data-arrow
      :aria-label="`On to ${props.next.label}`"
      :title="`Goes to the top of ${props.next.label}`"
      @click="editor.goTo(props.next.id, $event.detail === 0)"
    >
      <svg viewBox="0 0 114 150" class="w-4/5" aria-hidden="true">
        <path d="M4 47H46V10L110 75L46 140V103H4Z" />
      </svg>
    </button>
  </div>
</template>

<style>
.stage-arrow {
  fill: var(--stage);
}
.stage-arrow:hover {
  background: color-mix(in oklab, var(--stage) 20%, transparent);
}
</style>
