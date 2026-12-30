<script setup lang="ts">
/**
 * The view in a node, which shows what the node opens. The app draws it. Where the node `plays`, a
 * press in the view neither moves the node nor pans the network, and the app hears of each press and
 * each key. Scroll still pans or zooms the network there. A node that the person can't use has a view
 * that takes no play.
 */
import { computed, inject } from 'vue';
import { editorContextKey } from './editor-context.ts';
import type { EditorNode } from './types.ts';

const props = defineProps<{ node: EditorNode }>();
defineSlots<{ default(): unknown }>();
const editor = inject(editorContextKey)!;

/** The keys that move the focus, leave something or only go with another key, so they play nothing. */
const NO_PLAY = new Set(['Tab', 'Escape', 'Shift', 'Alt', 'Control', 'Meta']);

const played = () => editor.play(props.node.id);
const stays = (event: Event) => event.stopPropagation();
/** What the view hears while the person can play with it. Vue Flow drags and pans on the presses. */
const heard = computed(() =>
  props.node.plays === true && props.node.unavailable === undefined
    ? {
        pointerdown: played,
        keydown: ({ key }: KeyboardEvent) => {
          if (!NO_PLAY.has(key)) {
            played();
          }
        },
        mousedown: stays,
        touchstart: stays,
        dblclick: stays,
      }
    : {},
);
</script>

<template>
  <div class="border-t border-default empty:hidden" data-node-view v-on="heard">
    <slot />
  </div>
</template>
