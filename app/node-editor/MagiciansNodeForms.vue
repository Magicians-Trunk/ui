<script setup lang="ts">
/**
 * The forms of nodes, one under another, on a page with no network. Each node shows its name, its
 * rows and its settings as its box in the node editor does, by the same components. The parent makes
 * each change, and gives new `nodes`. A `contents` slot draws more under a node's settings.
 */
import { nextTick, provide, shallowRef, useTemplateRef } from 'vue';
import { formContextKey } from './editor-context.ts';
import type { AskedRow, FormContext } from './editor-context.ts';
import { formChanges } from './form-changes.ts';
import NodeEditorRows from './NodeEditorRows.vue';
import NodeEditorSettings from './NodeEditorSettings.vue';
import { usePress } from './press.ts';
import type { EditorNode } from './types.ts';

const props = defineProps<{
  /** The nodes to show, in order. A node with `rows` lists them, each with its On switch. */
  nodes: EditorNode[];
  /** Why the person can't change anything, where they can't. */
  readOnly?: string;
  /**
   * What a press on a row that only shows a text does, by the row's property, as the row's tooltip
   * says it. The page then hears `press`. A row that it says nothing of takes no press.
   */
  presses?: (name: string) => string | undefined;
}>();
const emit = defineEmits<{
  /** The person gave one of a node's settings another value, by its property. */
  setting: [node: string, name: string, value: unknown];
  /** The person gave one of the settings of a row of a list node another value. */
  rowSetting: [node: string, row: string, name: string, value: unknown];
  /** The person switched a row of a list node on or off. */
  bypassRow: [node: string, row: string, bypassed: boolean];
  /** The person put the rows of a list node in another order, by their ids. */
  reorder: [node: string, rows: string[]];
  /** The person pressed a row that only shows a text, by its property. */
  press: [node: string, name: string];
}>();
defineSlots<{
  /** More of a node, under its settings. */
  contents?: (scope: { node: EditorNode }) => unknown;
}>();

const root = useTemplateRef<HTMLElement>('root');
const { pressed, afterPress } = usePress(root);
/** What the last move of a row did, which a screen reader hears. */
const said = shallowRef('');
/** Whether the person carries a row by its grip. */
let carries = false;
const asked = shallowRef<AskedRow>();
/** Nothing lights here, and no view moves along with a row. */
const stays = () => {};

const context: FormContext = {
  stages: false,
  far: false,
  marked: undefined,
  get readOnly() {
    return props.readOnly;
  },
  get given() {
    return props.nodes;
  },
  carrying: {
    start() {
      const starts = !carries;
      carries = true;
      return starts;
    },
    follow: stays,
    end: () => (carries = false),
  },
  asked,
  inView: () => true,
  isPressed: () => false,
  litItem: () => false,
  light: stays,
  /** A point of the page from the top of the forms, so a scroll under a row on the move counts. */
  pointAt({ x, y }) {
    const { left, top } = root.value!.getBoundingClientRect();
    return { x: x - left, y: y - top };
  },
  /** The forms stay where they are while the person carries a row. */
  cornerOf: () => ({ x: 0, y: 0 }),
  /** The row that the keys move has the focus on its grip, so the page scrolls to that. */
  show: () =>
    void nextTick(() =>
      root.value!.ownerDocument.activeElement!.scrollIntoView({ block: 'nearest' }),
    ),
  say: (words) => (said.value = words),
  ...formChanges(() => props.nodes, emit),
  afterPress,
  get press() {
    return props.presses === undefined
      ? undefined
      : { says: props.presses, run: (node: string, name: string) => emit('press', node, name) };
  },
};
provide(formContextKey, context);

defineExpose({
  /** Shows a row of a node's form, under its open heading, and puts the focus in its field. */
  showRow: (node: string, name: string) => (asked.value = { node, name }),
});
</script>

<template>
  <div ref="root" class="flex flex-col gap-3" data-node-editor @pointerdown.capture="pressed">
    <section
      v-for="node in props.nodes"
      :key="node.id"
      class="min-w-0 rounded border border-default bg-default"
      :aria-label="node.spoken ?? node.label"
      :data-node="node.id"
    >
      <h3 class="px-2 py-1.5 text-sm font-medium break-words">{{ node.label }}</h3>
      <p v-if="node.detail" class="px-2 pb-1.5 text-xs text-muted">{{ node.detail }}</p>
      <NodeEditorRows
        v-if="node.rows"
        :node="node.id"
        :node-label="node.label"
        :rows="node.rows"
        :flags="false"
        :unavailable="node.unavailable"
        :width="undefined"
      />
      <NodeEditorSettings
        v-if="node.settings"
        :node="node.id"
        :settings="node.settings"
        :locked="node.unavailable ?? props.readOnly"
        :width="undefined"
        :columns="1"
      />
      <div v-if="$slots.contents" class="border-t border-default empty:hidden">
        <slot name="contents" :node="node" />
      </div>
    </section>
    <p class="sr-only" role="status">{{ said }}</p>
  </div>
</template>
