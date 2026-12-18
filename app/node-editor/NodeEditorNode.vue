<script setup lang="ts">
/**
 * One node of the network: its ports, its choose button, its group and action buttons, and its
 * bypass and display flags where its kind has them. It draws `w-48` wide, or at the width the
 * parent gives. Where the editor expands groups in place, a grown group's card widens, and a room
 * under its head holds the nodes it holds, which the editor draws there. A list node shows its rows. A node the person can't use keeps every control,
 * `aria-disabled`, with why in its tooltip. A body that the parent gives in the default slot takes
 * the place of all of this but the ports, and the slot hands it the node's action and keys. What
 * the parent gives in the `contents` slot follows the rest, under it, past a rule, where the
 * pointer's drag and wheel stay with it and leave the network be. Where the parent gives nothing
 * for a node, the rule hides. Vue Flow turns the pointer off for a node that can't be dragged or
 * selected, so the node takes it back for its own controls.
 */
import type { Dimensions } from '@vue-flow/core';
import { computed, inject, onBeforeUnmount, onMounted, useSlots, useTemplateRef, watch } from 'vue';
import { DISABLED_LOOK } from '../utils/disabled-look.ts';
import { editorContextKey } from './editor-context.ts';
import { NODE_FRAME, nodeBorder } from './network.ts';
import { useNodeChoice } from './node-choice.ts';
import NodeEditorActions from './NodeEditorActions.vue';
import NodeEditorChoose from './NodeEditorChoose.vue';
import NodeEditorPort from './NodeEditorPort.vue';
import NodeEditorRows from './NodeEditorRows.vue';
import type { EditorNode, NodeKind } from './types.ts';

const props = defineProps<{
  node: EditorNode;
  kind: NodeKind;
  /**
   * Where the group is expanded in place: the width of its grown card, and the height of the room
   * under its head, in Vue Flow's pixels.
   */
  grown?: Dimensions;
}>();
defineSlots<{
  /**
   * The body of the node, which the parent draws. It runs the node's action, and its keys do
   * what the choose button's do: Enter runs the action, Shift-Enter chooses the node, and Alt
   * with an arrow key moves it.
   */
  default?: (scope: { runAction: () => void; keydown: (event: KeyboardEvent) => void }) => unknown;
  /** More of the node's body, under the editor's own and past a rule, which the parent draws. */
  contents?: () => unknown;
}>();
const editor = inject(editorContextKey)!;
const card = useTemplateRef<HTMLElement>('card');
const head = useTemplateRef<HTMLElement>('head');
/** Whether the parent draws the node's body. */
const drawn = useSlots().default !== undefined;
/** Why the person can't change the node, where they can't. */
const fixed = computed(() => props.node.unavailable ?? editor.readOnly);
/** Why the person can't bypass the node, where they can't. */
const unbypassable = computed(() => fixed.value ?? props.node.bypassUnavailable);
/** Whether the person can move the node. */
const movable = computed(() => fixed.value === undefined && editor.movable);
const label = computed(() => props.node.label);
const { chosen, runAction, keyed } = useNodeChoice(
  () => props,
  editor,
  () => movable.value,
);
/** The node's width: its grown card's while it is grown, else its own, where the parent gives one. */
const width = computed(() => {
  if (props.grown !== undefined) {
    return { width: `${props.grown.width}px` };
  }
  return props.node.width === undefined ? undefined : { width: `${props.node.width}rem` };
});

/**
 * Tells the editor the node's size before it grows, which a group grows from. While the group is
 * grown, its card keeps the width it has, and its head gives the height, with the card's frame.
 */
function measured() {
  const { offsetWidth, offsetHeight, clientHeight } = card.value!;
  editor.measure(
    props.node.id,
    props.grown === undefined
      ? { width: offsetWidth, height: offsetHeight }
      : { height: head.value!.offsetHeight + offsetHeight - clientHeight },
  );
}
let observer: ResizeObserver | undefined;
/**
 * Measures the node while the editor expands groups in place, and stops when it doesn't. The head
 * changes size whenever the card does before it grows, and it alone changes while the card is grown.
 */
function observe(on: boolean) {
  observer?.disconnect();
  observer = on ? new ResizeObserver(measured) : undefined;
  observer?.observe(head.value!);
}
onMounted(() => watch(() => editor.expandInPlace, observe, { immediate: true }));
onBeforeUnmount(() => {
  observer?.disconnect();
  editor.forget(props.node.id);
});

/** Where each of a side's ports sits along it, evenly spaced. */
const along = (place: number, count: number) => (place + 1) / (count + 1);
</script>

<template>
  <div
    ref="card"
    :class="
      drawn
        ? undefined
        : [
            NODE_FRAME,
            'flex-col',
            { 'w-48': width === undefined },
            nodeBorder(chosen, props.node.bypassed),
          ]
    "
    class="pointer-events-auto"
    :style="width"
    :data-node="props.node.id"
  >
    <NodeEditorPort
      v-for="(port, place) in props.kind.inputs"
      :key="port.id"
      :node="props.node.id"
      :node-label="label"
      :port="port"
      :input="true"
      :along="along(place, props.kind.inputs.length)"
      :unavailable="props.node.unavailable"
    />
    <div ref="head" data-node-head>
      <slot :run-action="runAction" :keydown="keyed">
        <div class="flex min-h-14">
          <NodeEditorChoose :node="props.node" :kind="props.kind" :movable="movable" />
          <NodeEditorActions :node="props.node" :kind="props.kind" />
          <span
            v-if="props.kind.flags"
            class="flex w-6 flex-col border-l border-default text-xs font-bold"
          >
            <button
              type="button"
              class="flex-1 rounded-tr-lg"
              :class="[
                DISABLED_LOOK,
                props.node.bypassed ? 'bg-warning text-inverted' : 'bg-elevated text-muted',
              ]"
              :aria-label="`Bypass ${label}`"
              :aria-pressed="props.node.bypassed"
              :aria-disabled="unbypassable === undefined ? undefined : 'true'"
              :title="unbypassable ?? 'Bypasses the node, so its input passes through unchanged'"
              @click="
                unbypassable === undefined && editor.bypass(props.node.id, !props.node.bypassed)
              "
            >
              B
            </button>
            <button
              type="button"
              class="flex-1 rounded-br-lg"
              :class="[
                DISABLED_LOOK,
                props.node.displayed ? 'bg-primary text-inverted' : 'bg-elevated text-muted',
              ]"
              :aria-label="`Display ${label}`"
              :aria-pressed="props.node.displayed"
              :aria-disabled="props.node.unavailable === undefined ? undefined : 'true'"
              :title="props.node.unavailable ?? 'Shows the output at this node'"
              @click="props.node.unavailable === undefined && editor.display(props.node.id)"
            >
              D
            </button>
          </span>
        </div>
        <NodeEditorRows
          v-if="props.kind.form === 'list'"
          :node="props.node.id"
          :rows="props.node.rows ?? []"
          :unavailable="props.node.unavailable"
        />
        <div
          v-if="$slots.contents"
          class="nodrag nowheel border-t border-default empty:hidden"
          data-node-contents
        >
          <slot name="contents" />
        </div>
      </slot>
    </div>
    <div
      v-if="props.grown"
      :class="
        drawn
          ? 'rounded-b-lg border border-t-0 border-accented bg-default'
          : 'border-t border-default'
      "
      :style="{ height: `${props.grown.height}px` }"
      data-room
    />
    <NodeEditorPort
      v-for="(port, place) in props.kind.outputs"
      :key="port.id"
      :node="props.node.id"
      :node-label="label"
      :port="port"
      :input="false"
      :along="along(place, props.kind.outputs.length)"
      :unavailable="props.node.unavailable"
    />
  </div>
</template>
