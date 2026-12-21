<script setup lang="ts">
/**
 * An item that an app draws in a box of MagiciansNodeEditor, in its `contents` slot, such as a file.
 * A press on it lights its path over stages, and a second press puts the light out. It fades while
 * the path leaves it out. The app gives its name in the slot.
 */
import { useNodeId } from '@vue-flow/core';
import { computed, inject } from 'vue';
import { editorContextKey } from './editor-context.ts';

const props = defineProps<{
  /** The id of the item, which is unique in its box. */
  item: string;
  /** What a press on the item does, as its tooltip says it. */
  title: string;
}>();
defineSlots<{
  /** What the item shows, such as its name. */
  default?: () => unknown;
}>();
const node = useNodeId();
const editor = inject(editorContextKey)!;
const pressed = computed(() => editor.isPressed(node, props.item));
const on = computed(() => editor.litItem(node, props.item));
</script>

<template>
  <button
    type="button"
    class="block w-full truncate rounded-sm px-1 text-left"
    :class="pressed ? 'bg-primary text-inverted' : 'hover:bg-elevated'"
    :aria-pressed="pressed"
    :title="props.title"
    :data-item="props.item"
    :data-on="on || undefined"
    @click="editor.light(node, props.item)"
  >
    <slot />
  </button>
</template>
