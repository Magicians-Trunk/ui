<script setup lang="ts">
/**
 * One wire over stages. A wire inside a stage always draws. A wire from one stage to another draws
 * only while it is on the lit path, with what it says. From top to bottom, that one goes through the
 * points that the layout gives, round the boxes. Zoomed out to the titles, where the boxes would cover
 * them, a wire shows no words.
 */
import { BaseEdge, BezierEdge } from '@xyflow/vue';
import type { Edge, EdgeProps } from '@xyflow/vue';
import { computed, inject } from 'vue';
import { editorContextKey } from './editor-context.ts';
import type { DrawnWire } from './stage-layout.ts';

const props = defineProps<{ wire: EdgeProps<Edge<DrawnWire>> }>();
const editor = inject(editorContextKey)!;
const on = computed(() => editor.litWire(props.wire.id));
/** What the wire says, where the space between the boxes holds it. */
const label = computed(() => (editor.far ? undefined : props.wire.label));
/** How the wire draws where the layout gives its points: its line, and the middle of it for its words. */
const round = computed(() => {
  const { way } = props.wire.data!;
  if (way === undefined) {
    return undefined;
  }
  const middle = way[Math.floor(way.length / 2)]!;
  return {
    path: `M${way.map(({ x, y }) => `${x} ${y}`).join('L')}`,
    labelX: middle.x,
    labelY: middle.y,
  };
});
</script>

<template>
  <g v-if="on || !props.wire.data!.crosses" data-wire :data-on="on || undefined">
    <!-- A press beside the wire is the frame's, such as on the button that folds it. -->
    <BaseEdge
      v-if="round"
      v-bind="round"
      :label="label"
      :marker-end="props.wire.markerEnd"
      :style="props.wire.style"
      :interaction-width="0"
    />
    <BezierEdge v-else v-bind="props.wire" :label="label" />
  </g>
</template>
