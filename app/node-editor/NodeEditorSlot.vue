<script setup lang="ts">
/**
 * The dashed slot at the place where the node that the person carries would land. The node draws
 * over it, as far from it as the pointer carries it.
 */
import { computed, inject } from 'vue';
import { editorContextKey } from './editor-context.ts';

const props = defineProps<{ node: string; colour: string | undefined }>();
const editor = inject(editorContextKey)!;
const shows = computed(() => editor.carried === props.node);
</script>

<template>
  <div
    v-if="shows"
    class="move-slot absolute inset-0 -z-10 rounded-lg border-2 border-dashed"
    :style="{ '--stage': props.colour }"
    data-move-slot
  />
</template>

<style>
.move-slot {
  border-color: var(--stage, var(--ui-primary));
  background: color-mix(in oklab, var(--stage, var(--ui-primary)) 10%, transparent);
  translate: calc(var(--carried-x, 0px) * -1) calc(var(--carried-y, 0px) * -1);
}
</style>
