<script setup lang="ts">
/**
 * An edge between two parts of a split (`windowing/split-window.ts`), where the layout draws it.
 * It is the Trunk's resize edge (`MagiciansPanelGutter`). A drag, or a move from the keyboard,
 * gives one side's room to the other. Its name says what it resizes (`edgeName`): beside the kept
 * group, the other side, as "Secondary Side Bar width", and between two others, both, as "Sash
 * between History and Proposed Changes".
 */
import type { GutterRects } from './layout-rects.ts';
import type { Layout, LayoutNode } from './layout.ts';
import { edgeName } from './split-window.ts';
import type { PlaceName } from './split-window.ts';
import { placed } from './press.ts';
import MagiciansPanelGutter from './MagiciansPanelGutter.vue';
import { computed } from 'vue';

const props = defineProps<{
  edge: GutterRects;
  /** The layout the edge is in. */
  layout: Layout;
  /** The id of the kept group, which holds the document. */
  keep: string;
  /** What a person reads a group or a split called, on its edge. */
  nameOf: (node: LayoutNode) => PlaceName;
}>();
const emit = defineEmits<{
  /** A drag of it starts. */
  start: [];
  /** How far the drag is from its start, in pixels. */
  move: [delta: number];
  /** The drag ended, and whether it was cancelled. */
  end: [cancelled: boolean];
  /** How far a key moves it, in pixels. */
  by: [delta: number];
  /** Folds the node the sash names, or brings it back. */
  fold: [node: string];
  /** Gives the two parts beside it the same room. */
  even: [splitId: string, index: number];
}>();

const named = computed(() => edgeName(props.layout, props.edge, props.keep, props.nameOf));
</script>

<template>
  <MagiciansPanelGutter
    class="absolute"
    data-slot="handle"
    :style="placed(edge.rect)"
    :dir="edge.dir"
    :enabled="edge.enabled"
    :opens="edge.opens"
    :share="edge.share"
    :label="named.label"
    :resizes="named.resizes"
    held="A folded panel beside it keeps its size"
    :controls="named.controls"
    @start="emit('start')"
    @move="emit('move', $event)"
    @end="emit('end', $event)"
    @by="emit('by', $event)"
    @fold="emit('fold', named.folds)"
    @even="emit('even', edge.splitId, edge.index)"
  />
</template>
