<script setup lang="ts">
/**
 * One port of a node, where a wire comes in or goes out. A drag from an output port to an input
 * port draws a wire. Its button wires with the keyboard: a press on an output port starts a wire,
 * and a press on an input port ends it there. With no wire started, a press on an input port takes
 * off the wires that end there, unless the editor refuses it. A port that can't take the press is
 * `aria-disabled`, and its tooltip says why. In a network the person can't change, and
 * over stages whose wires the app keeps as they are, the ports leave the Tab order, so Tab moves
 * from node to node.
 */
import { Handle, Position } from '@xyflow/vue';
import { computed, inject } from 'vue';
import { DISABLED_LOOK } from '../theme/disabled-look.ts';
import { editorContextKey } from './editor-context.ts';
import type { NodePort } from './types.ts';

const props = defineProps<{
  node: string;
  /** The label of the node, as the port's name and tooltip say it. */
  nodeLabel: string;
  port: NodePort;
  input: boolean;
  /** The side that the port stands on. */
  side: Position;
  /** Where the port sits along its side, from 0 to 1. */
  along: number;
  /** Why the node can't be used, where it can't. */
  unavailable: string | undefined;
}>();
const editor = inject(editorContextKey)!;
const end = computed(() => ({ node: props.node, port: props.port.id }));
const started = computed(
  () => editor.wireFrom.value?.node === props.node && editor.wireFrom.value.port === props.port.id,
);
const sources = computed(() => editor.wiredFrom(end.value));

/** Why the port takes no wire at all, where it takes none. */
const blocked = computed(() => props.unavailable ?? editor.readOnly);

/** Whether no wire changes by hand here, so Tab has nothing to do at the port. */
const unwired = computed(
  () => editor.readOnly !== undefined || (editor.stages && editor.unwireRefusal !== undefined),
);

/** Why a press on the port does nothing, or nothing when it does something. */
const reason = computed(() => {
  if (blocked.value !== undefined || !props.input) {
    return blocked.value;
  }
  if (editor.wireFrom.value !== undefined) {
    return editor.refusal(end.value);
  }
  return sources.value.length === 0
    ? 'No wire is started. Press an output port first.'
    : editor.unwireRefusal;
});

/** What a press on the port does. */
const says = computed(() => {
  if (!props.input) {
    return started.value
      ? `Cancels the wire from ${props.nodeLabel}`
      : `Starts a wire from ${props.nodeLabel}, which a press on an input port ends`;
  }
  if (editor.wireFrom.value !== undefined) {
    return `Ends the wire at ${props.nodeLabel}`;
  }
  return `Takes off the wire from ${sources.value.map(({ label }) => label).join(' and ')}`;
});

const name = computed(() => `${props.port.label} of ${props.nodeLabel}`);
const offset = computed(() => `${props.along * 100}%`);
/** Whether the port stands on the top or the bottom of its node. */
const upright = computed(() => props.side === Position.Top || props.side === Position.Bottom);

function pressed() {
  if (reason.value === undefined) {
    editor.wire(end.value, props.input);
  }
}
</script>

<template>
  <Handle
    :id="props.port.id"
    :type="props.input ? 'target' : 'source'"
    :position="props.side"
    :is-connectable="blocked === undefined"
    class="size-3! border-0! bg-transparent!"
    :style="upright ? { left: offset } : { top: offset }"
  >
    <button
      type="button"
      class="pointer-events-auto block size-3 rounded-full border-2 border-default bg-accented"
      :class="[DISABLED_LOOK, { 'ring-2 ring-primary': started }]"
      :aria-label="name"
      :aria-pressed="props.input ? undefined : started"
      :aria-disabled="reason === undefined ? undefined : 'true'"
      :tabindex="unwired ? -1 : undefined"
      :title="reason ?? says"
      @click="pressed"
    />
  </Handle>
</template>
