<script setup lang="ts">
/**
 * The button that chooses a node, in the network and in its list form: the node's label, its
 * state for a screen reader, its detail and its mark. What a press and each key do is
 * `useNodeChoice`'s. A node the person can't use keeps it, `aria-disabled`, with why in its tooltip.
 */
import { UIcon } from '#components';
import { inject } from 'vue';
import { DISABLED_LOOK } from '../theme/disabled-look.ts';
import { editorContextKey } from './editor-context.ts';
import { useNodeChoice } from './node-choice.ts';
import type { EditorNode, NodeKind } from './types.ts';

const props = defineProps<{
  node: EditorNode;
  kind: NodeKind;
  /** Whether the person can move the node with Alt and an arrow key. */
  movable: boolean;
}>();
const editor = inject(editorContextKey)!;
const { chosen, state, says, choose, keyed } = useNodeChoice(
  () => props,
  editor,
  () => props.movable,
);
</script>

<template>
  <button
    type="button"
    class="min-w-0 flex-1 px-2 py-1.5 text-left"
    data-choose
    :class="DISABLED_LOOK"
    :aria-pressed="chosen"
    :aria-disabled="props.node.unavailable === undefined ? undefined : 'true'"
    :title="props.node.unavailable ?? says"
    @click="choose"
    @keydown="keyed"
  >
    <span class="block truncate text-sm font-semibold">{{ props.node.label }}</span>
    <span class="sr-only">, {{ state }}</span>
    <span v-if="props.node.detail" class="block truncate text-xs text-muted">
      {{ props.node.detail }}
    </span>
    <span v-if="props.node.mark" class="flex items-center gap-1 text-xs text-muted" data-mark>
      <UIcon name="i-lucide-triangle-alert" class="size-3 shrink-0 text-warning" />
      <span class="truncate">{{ props.node.mark }}</span>
    </span>
  </button>
</template>
