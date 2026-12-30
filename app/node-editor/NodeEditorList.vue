<script setup lang="ts">
/**
 * The network as a list of its nodes in the Tab order, for a pane too narrow to draw it. It scrolls,
 * and keeps its place while a `KeepAlive` of the app holds it off the page.
 * Where the editor expands groups in place, an expanded group lists the nodes it holds under it,
 * indented, in the same order.
 */
import { computed, inject, onActivated, useTemplateRef } from 'vue';
import { editorContextKey } from './editor-context.ts';
import { inOrder, kindOf } from './network.ts';
import NodeEditorListItem from './NodeEditorListItem.vue';
import type { EditorNode, NodeKind } from './types.ts';

// The list draws itself, for the nodes that a group holds.
defineOptions({ name: 'NodeEditorList' });
const props = defineProps<{
  nodes: EditorNode[];
  kinds: NodeKind[];
  /** The ids of the nodes in the Tab order, which the nodes of an expanded group follow. */
  order: string[];
  /** The label of the expanded group whose nodes the list holds, where it is one. */
  holder?: string;
}>();
defineSlots<{
  /** The view of a node that lists it, which the parent draws. */
  view?: (scope: { node: EditorNode; kind: NodeKind }) => unknown;
}>();
const editor = inject(editorContextKey)!;
/** Each node with its kind, and the nodes it holds in order, where it is a group expanded in place. */
const rows = computed(() =>
  props.nodes.map((node) => ({
    node,
    kind: kindOf(props.kinds, node),
    held:
      editor.expandInPlace && node.nodes !== undefined && editor.expanded.includes(node.id)
        ? inOrder(node.nodes, props.order)
        : undefined,
  })),
);

const list = useTemplateRef<HTMLElement>('list');
/** How far down the list the person is, in pixels. The browser forgets it once the list is off the page. */
let place = 0;
const scrolled = () => (place = list.value!.scrollTop);
onActivated(() => (list.value!.scrollTop = place));
</script>

<template>
  <!-- Tailwind takes the list style off, and with it Safari's list role, so it is named here. -->
  <ol
    ref="list"
    role="list"
    :class="
      props.holder === undefined
        ? 'flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2'
        : 'flex flex-col gap-2 ps-4'
    "
    @scroll.passive="scrolled"
    :aria-label="props.holder === undefined ? 'Nodes of the network' : `Nodes in ${props.holder}`"
  >
    <template v-for="row in rows" :key="row.node.id">
      <NodeEditorListItem :node="row.node" :kind="row.kind">
        <template v-if="$slots.view" #view>
          <slot name="view" :node="row.node" :kind="row.kind" />
        </template>
      </NodeEditorListItem>
      <li v-if="row.held">
        <NodeEditorList
          :nodes="row.held"
          :kinds="props.kinds"
          :order="props.order"
          :holder="row.node.label"
        >
          <template v-if="$slots.view" #view="held">
            <slot name="view" v-bind="held" />
          </template>
        </NodeEditorList>
      </li>
    </template>
  </ol>
</template>
