<script setup lang="ts">
/**
 * The frame of a stage, in the stage's colour, with its name at the top. A press on the name goes
 * to the top of the stage. A frame inside a stage draws dashed, and a press on its name lights its
 * path. A frame whose nodes are out of their own order has a mark beside its name, and at a size to
 * read, a button that puts them back. The buttons that add a node stand after its last box. The
 * button beside the name folds the frame shut and opens it again. The heading grows as the network
 * zooms out, so it stays large enough to read, and never wider than its frame. Where every stage
 * shows, it has the size of every other title, and takes two lines where it needs them. The boxes that the
 * frame holds are nodes of their own, which the editor draws over it. Only the heading and the ports
 * take the pointer, so a click or a drag between the boxes is the empty canvas's.
 */
import { UIcon } from '#components';
import { computed, inject } from 'vue';
import { editorContextKey } from './editor-context.ts';
import type { StagedLook } from './expand.ts';
import { DISABLED_LOOK } from '../theme/disabled-look.ts';
import NodeEditorAdds from './NodeEditorAdds.vue';
import NodeEditorPort from './NodeEditorPort.vue';
import { stageEdge } from './network.ts';
import { headingSize } from './title-fit.ts';
import type { EditorNode, NodeKind } from './types.ts';

const props = defineProps<{ node: EditorNode; kind: NodeKind; look: StagedLook }>();
const editor = inject(editorContextKey)!;
const open = computed(() => editor.expanded.includes(props.node.id));
/** How much of its row a heading takes at the most, so it stays clear of the boxes under it. */
const OF_ROW = 0.6;
/** The room that the fold button and the margins take beside the name, in letters of its size. */
const BESIDE = 3.2;
/** The room that the mark of a frame out of its order takes beside the name, in the same letters. */
const MARK = 1.3;
/**
 * The heading's font size: that of every title while the boxes show only those. Else at least as large on the screen as small text, as far as its row and
 * the frame's width let it grow.
 */
const fontSize = computed(() => {
  const { size, head, title } = props.look;
  if (title !== undefined) {
    return `${title}px`;
  }
  const widest = headingSize(
    props.node.label,
    size.width,
    props.node.outOfOrder === undefined ? BESIDE : BESIDE + MARK,
  );
  return `min(max(1rem, 0.875rem / var(--zoom)), ${Math.min(widest, head * OF_ROW)}px)`;
});
/** What a press on the name does, after what the step of the frame does. */
const says = (press: string) =>
  props.node.does === undefined ? press : `${props.node.does}\n${press}`;
const sides = computed(() => props.look.sides);
const pressed = computed(() => editor.isPressed(props.node.id));
const onPath = computed(() => editor.litWithin(props.node));
/** Why the person can't put the nodes back in their own order, where they can't. */
const fixed = computed(() => props.node.unavailable ?? editor.readOnly);
</script>

<template>
  <div
    class="stage-frame relative rounded-2xl"
    :class="{ 'border-dashed': !props.look.stage, 'ring-2 ring-primary': pressed }"
    :style="{
      '--stage': stageEdge(props.node, props.look.colour),
      width: `${props.look.size.width}px`,
      height: `${props.look.size.height}px`,
    }"
    :data-frame="props.node.id"
    :data-on="onPath || undefined"
  >
    <template v-if="sides">
      <NodeEditorPort
        v-for="(port, place) in props.kind.inputs"
        :key="port.id"
        :node="props.node.id"
        :node-label="props.node.label"
        :port="port"
        :input="true"
        :side="sides.input"
        :along="(place + 1) / (props.kind.inputs.length + 1)"
        :unavailable="props.node.unavailable"
      />
      <NodeEditorPort
        v-for="(port, place) in props.kind.outputs"
        :key="port.id"
        :node="props.node.id"
        :node-label="props.node.label"
        :port="port"
        :input="false"
        :side="sides.output"
        :along="(place + 1) / (props.kind.outputs.length + 1)"
        :unavailable="props.node.unavailable"
      />
    </template>
    <div
      class="stage-heading pointer-events-auto absolute inset-x-0 top-0 flex items-center px-[0.4em] leading-tight font-semibold"
      :style="{ height: `${props.look.head}px`, fontSize }"
    >
      <button
        type="button"
        class="flex shrink-0 rounded-md p-[0.3em] hover:bg-accented"
        :aria-label="`Nodes in ${props.node.label}`"
        :aria-expanded="open"
        :title="open ? 'Folds the frame shut' : 'Opens the frame, to show what it holds'"
        @click="editor.toggle(props.node.id)"
      >
        <UIcon
          :name="open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
          class="block size-[1em]"
        />
      </button>
      <button
        v-if="props.look.stage"
        type="button"
        class="min-w-0 self-stretch rounded-md px-[0.2em] text-left hover:underline"
        :class="[
          editor.far ? 'line-clamp-2' : 'truncate',
          { 'flex-1': props.node.outOfOrder === undefined },
        ]"
        data-frame-title
        data-stage-name
        :title="says(`Goes to the top of ${props.node.label}`)"
        @click="editor.goTo(props.node.id, false)"
      >
        {{ props.node.label }}
      </button>
      <button
        v-else
        type="button"
        class="min-w-0 rounded-md px-[0.2em] text-left hover:underline"
        :class="[editor.far ? 'line-clamp-2' : 'truncate', { 'bg-primary text-inverted': pressed }]"
        data-frame-title
        :aria-pressed="pressed"
        :title="says(`${props.node.label}\nLights the path of the frame`)"
        @click="editor.light(props.node.id)"
      >
        {{ props.node.label }}
      </button>
      <template v-if="props.node.outOfOrder">
        <span
          role="img"
          class="flex shrink-0 p-[0.15em] text-warning"
          :aria-label="props.node.outOfOrder.why"
          :title="props.node.outOfOrder.why"
          data-out-of-order
        >
          <UIcon name="i-lucide-arrow-up-down" class="block size-[1em]" />
        </span>
        <button
          v-if="!editor.far"
          type="button"
          class="ms-auto me-[0.6em] shrink-0 rounded-md border border-default bg-elevated px-2 py-0.5 text-xs font-normal text-default hover:bg-accented"
          :class="DISABLED_LOOK"
          :aria-label="`${props.node.outOfOrder.label}, ${props.node.label}`"
          :aria-disabled="fixed === undefined ? undefined : 'true'"
          :title="fixed ?? props.node.outOfOrder.says"
          @click="fixed === undefined && editor.putInOrder(props.node.id)"
        >
          {{ props.node.outOfOrder.label }}
        </button>
      </template>
    </div>
    <NodeEditorAdds
      v-if="open && props.look.adds"
      :node="props.node"
      frame
      class="absolute"
      :style="{ left: `${props.look.adds.x}px`, top: `${props.look.adds.y}px` }"
    />
  </div>
</template>

<style>
/* The edge keeps its width on the screen as the network zooms out. */
.stage-frame {
  border-width: max(0.125rem, 0.0625rem / var(--zoom));
  --line: color-mix(in oklab, var(--stage) var(--stage-share), var(--ui-text-highlighted));
  border-color: color-mix(in oklab, var(--line) var(--stage-edge-share), var(--ui-bg));
  background: color-mix(in oklab, var(--stage) 5%, var(--ui-bg));
}
/* The stage's colour, mixed with the text's own, so a pale or a dark one still reads. */
.stage-heading {
  color: color-mix(in oklab, var(--stage) 40%, var(--ui-text-highlighted));
}
</style>
