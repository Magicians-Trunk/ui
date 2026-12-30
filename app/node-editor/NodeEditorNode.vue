<script setup lang="ts">
/**
 * One node of the network: its ports, its choose button, its group and action buttons, and its
 * bypass and display flags where its kind has them. It draws `w-48` wide, or at the width the
 * parent gives, and as high as what it holds, or at the height the parent gives. Where the editor expands groups in place, a grown group's card widens, and a room
 * under its head holds the nodes it holds, which the editor draws there. A list node shows its rows,
 * and a node with settings shows them as a form. A skipped node draws faded, but for its buttons. A node the person can't use keeps every control,
 * `aria-disabled`, with why in its tooltip. A body that the parent gives in the default slot takes
 * the place of all of this but the ports, and the slot hands it the node's action and keys. What the
 * parent gives in the `view` slot, a view of what the node opens, stands under its label. What
 * the parent gives in the `contents` slot follows the rest, under it, past a rule, where the
 * pointer's drag and wheel stay with it and leave the network be. Where the parent gives nothing
 * for a node, the rule hides. Vue Flow turns the pointer off for a node that can't be dragged or
 * selected, so the node takes it back for its own controls. In a stage, the node has a top edge in
 * the stage's colour. Zoomed out, its choose button covers it and shows only its label, at the one
 * size of every title, and the rest keeps its room and its state out of sight. A wheel over the contents of a node
 * in a stage stays with them only where they can scroll that way. A node that the person can move
 * has a grip at its left edge, which stands beside the box zoomed out. The buttons that add a node
 * after it stand under it.
 */
import { NodeEditorSettings } from '#build/node-settings';
import { Position } from '@vue-flow/core';
import type { Dimensions } from '@vue-flow/core';
import { computed, inject, onBeforeUnmount, onMounted, useSlots, useTemplateRef, watch } from 'vue';
import { DISABLED_LOOK } from '../theme/disabled-look.ts';
import { editorContextKey } from './editor-context.ts';
import type { StagedLook } from './expand.ts';
import { NODE_FRAME, nodeBorder, spokenName, stageEdge } from './network.ts';
import { useNodeChoice } from './node-choice.ts';
import NodeEditorActions from './NodeEditorActions.vue';
import NodeEditorAdds from './NodeEditorAdds.vue';
import NodeEditorChoose from './NodeEditorChoose.vue';
import NodeEditorGrip from './NodeEditorGrip.vue';
import NodeEditorPort from './NodeEditorPort.vue';
import NodeEditorRows from './NodeEditorRows.vue';
import NodeEditorView from './NodeEditorView.vue';
import { NodeHeading } from './node-heading.ts';
import { keepOwnScroll } from './own-scroll.ts';
import type { EditorNode, NodeKind } from './types.ts';

const props = defineProps<{
  node: EditorNode;
  kind: NodeKind;
  /**
   * Where the group is expanded in place: the width of its grown card, and the height of the room
   * under its head, in Vue Flow's pixels.
   */
  grown?: Dimensions;
  /** How the node draws in a stage, where it is in one. */
  staged?: StagedLook;
}>();
defineSlots<{
  /**
   * The body of the node, which the parent draws. It runs the node's action, and its keys do
   * what the choose button's do: Enter runs the action, Shift-Enter chooses the node, and Alt
   * with an arrow key moves it.
   */
  default?: (scope: { runAction: () => void; keydown: (event: KeyboardEvent) => void }) => unknown;
  /** A view of what the node opens, under its label, which the parent draws. */
  view?: () => unknown;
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
const label = computed(() => spokenName(props.node));
const { chosen, runAction, keyed } = useNodeChoice(
  () => props,
  editor,
  () => movable.value,
);
/**
 * The node's width: its grown card's while it is grown, the one that its stage laid it out at, or
 * else its own, where the parent gives one.
 */
const width = computed(() => {
  const laidOut = props.grown ?? props.staged?.size;
  if (laidOut !== undefined) {
    return { width: `${laidOut.width}px` };
  }
  return props.node.width === undefined ? undefined : { width: `${props.node.width}rem` };
});
/** The one height of what the card holds, where the parent gives one. */
const fixedHeight = computed(() =>
  props.staged !== undefined || props.node.height === undefined
    ? undefined
    : { height: `${props.node.height}rem` },
);

/** Whether the node is on the lit path, and whether only some of what it holds is. */
const onPath = computed(() => editor.litNode(props.node.id));
const inPart = computed(() => editor.litInPart(props.node.id));
const carried = computed(() => editor.carried === props.node.id);
/** The size of the grip: beside the title, or zoomed out, as large as the room beside the box. */
const GRIP = {
  near: { fontSize: '1rem', left: '0.125rem', top: '0', height: '3.5rem', width: '1.25rem' },
  far: {
    fontSize: 'min(1rem / var(--zoom), 1.25rem)',
    right: '100%',
    top: '0',
    padding: '0.1em 0',
  },
};

/** The sides that the node's ports stand on: its stage's, or else as the network runs. */
const sides = computed(
  () =>
    props.staged?.sides ??
    (editor.direction === 'down'
      ? { input: Position.Top, output: Position.Bottom }
      : { input: Position.Left, output: Position.Right }),
);
/** The size of the count of the marks, zoomed out, on the screen. */
const COUNT_SIZE = 'calc(0.75rem / var(--zoom))';
/** The font size of the title, where the box shows it alone. */
const farTitle = computed(() => (editor.far ? `${props.staged!.title}px` : undefined));
/** What fades while the person skips the node: all of it but its buttons. */
const faded = computed(() =>
  props.node.skippable === true && props.node.bypassed ? 'opacity-50' : undefined,
);
/** The look that the node's stage gives it: a top edge, and one height zoomed out. */
const stagedStyle = computed(
  () =>
    props.staged && {
      '--stage': stageEdge(props.node, props.staged.colour),
      height: editor.far ? `${props.staged.size.height}px` : undefined,
    },
);

/**
 * The node's size before it grows, which a group grows from. While the group is
 * grown, its card keeps the width it has, and its head gives the height, with the card's frame.
 * Zoomed out, the head gives the height of a node in a stage too.
 */
function sizeOfNode() {
  const { offsetWidth, offsetHeight, clientHeight } = card.value!;
  const own = head.value!.offsetHeight + offsetHeight - clientHeight;
  return {
    node: props.node.id,
    size:
      props.grown === undefined
        ? { width: offsetWidth, height: editor.far ? own : offsetHeight }
        : { height: own },
  };
}
let stopMeasuring: (() => void) | undefined;
/**
 * Has the editor measure the node while it expands groups in place, and stop when it doesn't. The
 * head changes size whenever the card does before it grows, and it alone changes while the card is
 * grown.
 */
function measureWhile(on: boolean) {
  stopMeasuring?.();
  stopMeasuring = on ? editor.measure(head.value!, sizeOfNode) : undefined;
}
onMounted(() => watch(() => editor.expandInPlace, measureWhile, { immediate: true }));
onBeforeUnmount(() => {
  stopMeasuring?.();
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
    :data-staged="props.staged ? '' : undefined"
    :style="[width, stagedStyle]"
    :data-node="props.node.id"
    :data-on="onPath || undefined"
    :data-in-part="inPart || undefined"
  >
    <NodeEditorPort
      v-for="(port, place) in props.kind.inputs"
      :key="port.id"
      :node="props.node.id"
      :node-label="label"
      :port="port"
      :input="true"
      :side="sides.input"
      :along="along(place, props.kind.inputs.length)"
      :unavailable="props.node.unavailable"
    />
    <NodeEditorGrip
      v-if="props.node.moves"
      class="absolute z-10"
      :style="editor.far ? GRIP.far : GRIP.near"
      :label="label"
      :carried="carried"
      :reason="fixed"
      @lift="editor.lift(props.node.id, $event)"
      @carry="editor.carry(props.node.id, $event)"
      @step="editor.step"
      @drop="editor.drop(props.node.id)"
      @back="editor.back(props.node.id, $event)"
    />
    <NodeEditorChoose
      v-if="farTitle !== undefined"
      :class="faded"
      :node="props.node"
      :kind="props.kind"
      :movable="movable"
      :title-size="farTitle"
      :count-size="COUNT_SIZE"
    />
    <div
      ref="head"
      :class="{
        invisible: editor.far,
        'overflow-clip [overflow-clip-margin:0.25rem]': fixedHeight,
      }"
      :style="fixedHeight"
      data-node-head
    >
      <slot :run-action="runAction" :keydown="keyed">
        <div class="flex min-h-14" :class="{ 'ps-4': props.node.moves }">
          <NodeHeading :level="props.node.heading">
            <NodeEditorChoose
              :class="faded"
              :node="props.node"
              :kind="props.kind"
              :movable="movable"
            />
          </NodeHeading>
          <NodeEditorActions :node="props.node" :kind="props.kind" />
          <span
            v-if="props.kind.flags"
            class="flex w-6 flex-col border-l border-default text-xs font-bold"
          >
            <button
              v-if="props.kind.flags === true"
              type="button"
              class="flex-1 rounded-tr-lg"
              :class="[
                DISABLED_LOOK,
                props.node.bypassed ? 'bg-warning text-inverted' : 'bg-elevated text-muted',
              ]"
              :aria-label="`Bypass ${label}`"
              :aria-pressed="props.node.bypassed"
              :aria-disabled="unbypassable === undefined ? undefined : 'true'"
              :title="
                unbypassable ??
                (props.node.bypassed
                  ? 'Runs the node again'
                  : 'Bypasses the node, so its input passes through unchanged')
              "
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
                { 'rounded-tr-lg': props.kind.flags === 'display' },
                DISABLED_LOOK,
                props.node.displayed ? 'bg-primary text-inverted' : 'bg-elevated text-muted',
              ]"
              :aria-label="`Display ${label}`"
              :aria-pressed="props.node.displayed"
              :aria-disabled="props.node.unavailable === undefined ? undefined : 'true'"
              :title="
                props.node.unavailable ??
                (props.node.displayed
                  ? 'Opens the output at this node, which shows now'
                  : 'Shows the output at this node')
              "
              @click="props.node.unavailable === undefined && editor.display(props.node.id)"
            >
              D
            </button>
          </span>
        </div>
        <NodeEditorView v-if="$slots.view" :node="props.node">
          <slot name="view" />
        </NodeEditorView>
        <NodeEditorRows
          v-if="props.kind.form === 'list'"
          :node="props.node.id"
          :class="faded"
          :node-label="label"
          :rows="props.node.rows ?? []"
          :flags="props.kind.flags === true"
          :unavailable="props.node.unavailable"
          :width="width?.width"
        />
        <NodeEditorSettings
          v-if="props.node.settings"
          :class="faded"
          :node="props.node.id"
          :settings="props.node.settings"
          :locked="fixed"
          :width="width?.width"
        />
        <div
          v-if="$slots.contents"
          class="nodrag border-t border-default empty:hidden"
          :class="{ nowheel: props.staged === undefined }"
          data-node-contents
          @wheel="props.staged && keepOwnScroll($event)"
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
    <NodeEditorAdds
      v-if="props.staged"
      :node="props.node"
      :frame="false"
      class="absolute top-full mt-2"
    />
    <NodeEditorPort
      v-for="(port, place) in props.kind.outputs"
      :key="port.id"
      :node="props.node.id"
      :node-label="label"
      :port="port"
      :input="false"
      :side="sides.output"
      :along="along(place, props.kind.outputs.length)"
      :unavailable="props.node.unavailable"
    />
  </div>
</template>

<style>
[data-node][data-staged] {
  border-top: 0.25rem solid
    color-mix(in oklab, var(--stage) var(--stage-share), var(--ui-text-highlighted));
}
</style>
