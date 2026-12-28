<script setup lang="ts">
/**
 * The buttons that add a node at the place where they stand, such as under a box. In a frame, they
 * stand one under another.
 */
import { computed, inject } from 'vue';
import { DISABLED_LOOK } from '../theme/disabled-look.ts';
import { editorContextKey } from './editor-context.ts';
import { spokenName } from './network.ts';
import type { EditorNode } from './types.ts';

const props = defineProps<{
  node: EditorNode;
  /** Whether the node is a frame, which holds the place, rather than a box that comes before it. */
  frame: boolean;
}>();
const editor = inject(editorContextKey)!;
/** The buttons, each with why the person can't press it, where they can't. */
const buttons = computed(() =>
  props.node.adds?.map((button) => ({
    ...button,
    reason: props.node.unavailable ?? editor.readOnly ?? button.unavailable,
  })),
);
</script>

<template>
  <div
    v-if="buttons !== undefined && !editor.far"
    class="add-buttons flex gap-1"
    :class="{ 'flex-col items-start': props.frame }"
    data-adds
  >
    <button
      v-for="{ id, label, says, reason } in buttons"
      :key="id"
      type="button"
      class="pointer-events-auto rounded-full border border-accented bg-elevated px-2.5 py-0.5 text-xs whitespace-nowrap hover:bg-accented"
      :class="DISABLED_LOOK"
      :aria-label="`${label}, ${props.frame ? 'in' : 'after'} ${spokenName(props.node)}`"
      :aria-disabled="reason === undefined ? undefined : 'true'"
      :title="reason ?? says"
      @click="reason === undefined && editor.add(props.node.id, id)"
    >
      + {{ label }}
    </button>
  </div>
</template>

<style>
/* The places that the buttons stand for change while the person moves a node. */
.network-moving .add-buttons {
  visibility: hidden;
}
</style>
