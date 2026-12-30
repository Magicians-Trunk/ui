<script setup lang="ts">
/**
 * One node in the list form of the network: its choose button, its group and action buttons, and under
 * them its view, where the node lists it.
 */
import { computed, inject } from 'vue';
import { editorContextKey } from './editor-context.ts';
import { NODE_FRAME, nodeBorder } from './network.ts';
import { isChosen } from './node-choice.ts';
import NodeEditorActions from './NodeEditorActions.vue';
import NodeEditorChoose from './NodeEditorChoose.vue';
import NodeEditorView from './NodeEditorView.vue';
import { NodeHeading } from './node-heading.ts';
import type { EditorNode, NodeKind } from './types.ts';

const props = defineProps<{ node: EditorNode; kind: NodeKind }>();
defineSlots<{ view?: () => unknown }>();
const editor = inject(editorContextKey)!;
const on = computed(() => editor.litWithin(props.node));
const chosen = computed(() => isChosen(editor, props.node.id));
</script>

<template>
  <li
    :class="[NODE_FRAME, 'flex-wrap', nodeBorder(chosen, props.node.bypassed)]"
    :data-node="props.node.id"
    :data-on="on || undefined"
  >
    <NodeHeading :level="props.node.heading">
      <NodeEditorChoose :node="props.node" :kind="props.kind" :movable="false" listed />
    </NodeHeading>
    <NodeEditorActions :node="props.node" :kind="props.kind" />
    <NodeEditorView
      v-if="props.node.viewListed && $slots.view"
      class="basis-full"
      :node="props.node"
    >
      <slot name="view" />
    </NodeEditorView>
  </li>
</template>
