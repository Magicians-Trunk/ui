<script setup lang="ts">
/** One node in the list form of the network: its choose button, and its group and action buttons. */
import { computed, inject } from 'vue';
import { editorContextKey } from './editor-context.ts';
import { NODE_FRAME, nodeBorder } from './network.ts';
import { isChosen } from './node-choice.ts';
import NodeEditorActions from './NodeEditorActions.vue';
import NodeEditorChoose from './NodeEditorChoose.vue';
import type { EditorNode, NodeKind } from './types.ts';

const props = defineProps<{ node: EditorNode; kind: NodeKind }>();
const editor = inject(editorContextKey)!;
const on = computed(() => editor.litWithin(props.node));
const chosen = computed(() => isChosen(editor, props.node.id));
</script>

<template>
  <li
    :class="[NODE_FRAME, nodeBorder(chosen, props.node.bypassed)]"
    :data-node="props.node.id"
    :data-on="on || undefined"
  >
    <NodeEditorChoose :node="props.node" :kind="props.kind" :movable="false" listed />
    <NodeEditorActions :node="props.node" :kind="props.kind" />
  </li>
</template>
