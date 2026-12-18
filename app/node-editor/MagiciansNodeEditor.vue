<script setup lang="ts">
/**
 * A network of nodes with input and output ports and wires between them, on Vue Flow. It knows
 * nothing of what the nodes do: it takes the nodes, the wires and the node kinds as props, and
 * emits each change the person asks for, for its parent to make. The parent hears which node the
 * person chose, so an inspector beside it can show that node's settings. Where `chooseSeveral` is
 * on, Shift-click or Command-click, Ctrl-click off the Mac, chooses more nodes of the same network besides that one, as Houdini's network
 * editor does, for the parent to act on them together. A group node opens to
 * the network it holds, and the path above the network leads back out. Where `expandInPlace` is
 * on, a group instead expands in place: its card grows to show the nodes it holds, the nodes beside
 * it and under it move aside, and the same button collapses it. Where `readOnly` gives a
 * reason, every control stays, disabled, with that reason in its tooltip. The parent can draw the
 * body of each node in the `node` slot, and the editor still draws its ports. Or it can add to the
 * editor's own body, under the label and the rows, in the `contents` slot, such as what the node
 * holds that the person drags to another node. The parent can also
 * fix where the nodes sit, set how far the network zooms, fit it by the parent's own layout, and
 * add controls after the zoom buttons in the `controls` slot. Scroll zooms the network, or with
 * `scrollPans` it pans, and a touchpad pinch or Command-scroll, Ctrl-scroll off the Mac, zooms.
 * Tab moves through the nodes in the `order` the parent gives. Below the `listBelow` width, the
 * network shows as a list of its nodes in that order. When the forms swap, the network fits and
 * the person's focus stays on the same node.
 */
import { UButton } from '#components';
import { ConnectionMode, Panel, VueFlow, useVueFlow } from '@vue-flow/core';
import type { Connection, Dimensions, NodeDragEvent, ViewportTransform } from '@vue-flow/core';
import { MiniMap } from '@vue-flow/minimap';
import { computed, nextTick, provide, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { onMac } from '../platform/on-mac.ts';
import { editorContextKey } from './editor-context.ts';
import { useExpandInPlace } from './expand.ts';
import { useFormFocus } from './form-focus.ts';
import { listFormStyle, useShownForm } from './list-form.ts';
import type { EditorForm } from './list-form.ts';
import {
  MAP_SIZE,
  NARROW_PANE,
  ZOOM_RANGE,
  groupsOn,
  inOrder,
  networkAt,
  pinchedAt,
} from './network.ts';
import NodeEditorList from './NodeEditorList.vue';
import NodeEditorNode from './NodeEditorNode.vue';
import NodeEditorPath from './NodeEditorPath.vue';
import type {
  EditorNode,
  EditorWire,
  NetworkDirection,
  NodeKind,
  NodeRow,
  WireEnd,
} from './types.ts';

const props = withDefaults(
  defineProps<{
    nodes: EditorNode[];
    wires: EditorWire[];
    kinds: NodeKind[];
    /** The name of the top network, as the path above the network shows it. */
    rootLabel: string;
    direction?: NetworkDirection;
    /** Why the person can't change the network, where they can't. */
    readOnly?: string;
    /** Why a wire from `from` can't end at `to`, where the parent refuses it. */
    wireRefusal?: (from: WireEnd, to: WireEnd) => string | undefined;
    /** Why a press on an input port can't take off its wires, where the parent refuses it. */
    unwireRefusal?: string;
    /** Whether the person can move the nodes. Where they can't, the parent lays them out. */
    movable?: boolean;
    /** Whether Shift-click or Command-click, Ctrl-click off the Mac, chooses more nodes besides the one chosen. */
    chooseSeveral?: boolean;
    /** How far the network zooms out. */
    minZoom?: number;
    /** How far the network zooms in. */
    maxZoom?: number;
    /**
     * The viewport that fits the whole network in a pane of the given size, by the parent's own
     * layout, which needs no measured nodes. The editor fits with it when its pane is ready, on a
     * press of its fit button, when a group opens, and each time the parent gives a new one.
     * Without it, the editor fits the nodes as Vue Flow measures them.
     */
    fitViewport?: (pane: Dimensions) => ViewportTransform;
    /**
     * Whether scroll pans the network, and pinch or Command-scroll, Ctrl-scroll off the Mac,
     * zooms it. Without it, scroll zooms.
     */
    scrollPans?: boolean;
    /**
     * The ids of the nodes in the order that Tab moves through them, and the list form lists
     * them. The nodes it leaves out follow, in their own order.
     */
    order?: string[];
    /** The pane's width in rem below which the network shows as a list of its nodes. */
    listBelow?: number;
    /** Whether a group's card grows in place to show the nodes it holds, rather than open. */
    expandInPlace?: boolean;
  }>(),
  {
    direction: 'right',
    readOnly: undefined,
    wireRefusal: () => undefined,
    unwireRefusal: undefined,
    movable: true,
    chooseSeveral: false,
    minZoom: ZOOM_RANGE.min,
    maxZoom: ZOOM_RANGE.max,
    fitViewport: undefined,
    scrollPans: false,
    order: () => [],
    listBelow: undefined,
    expandInPlace: false,
  },
);
defineSlots<{
  /**
   * The body of a node, which the parent draws in place of the editor's own. It can run the
   * node's action, and give its keys to `keydown`, so Enter runs the action there too.
   */
  node?: (scope: {
    node: EditorNode;
    kind: NodeKind;
    runAction: () => void;
    keydown: (event: KeyboardEvent) => void;
  }) => unknown;
  /**
   * More of a node's body, under the editor's own and past a rule, which the parent draws for the
   * nodes it fills. The pointer's drag and wheel there stay with it. It doesn't draw where the `node`
   * slot is filled, since that body takes the place of the editor's own.
   */
  contents?: (scope: { node: EditorNode; kind: NodeKind }) => unknown;
  /** More controls, after the zoom buttons. */
  controls?: () => unknown;
}>();
/** The node the person chose. */
const selected = defineModel<string | undefined>('selected');
/** The other nodes chosen with Shift-click or Command-click, Ctrl-click off the Mac, besides `selected`, in the order they were chosen. */
const also = defineModel<string[]>('also', { default: () => [] });
/** The ids of the group nodes open, from the top network down. */
const path = defineModel<string[]>('path', { default: () => [] });
/** The ids of the groups expanded in place, where `expandInPlace` is on. */
const expanded = defineModel<string[]>('expanded', { default: () => [] });
const emit = defineEmits<{
  bypass: [node: string, bypassed: boolean];
  display: [node: string];
  move: [node: string, position: { x: number; y: number }];
  connect: [wire: Omit<EditorWire, 'id'>];
  disconnect: [wire: string];
  bypassRow: [node: string, row: string, bypassed: boolean];
  reorder: [node: string, rows: string[]];
  /** The person ran the action of a node that has one, which its `opens` says. */
  open: [node: string];
}>();

const top = computed(() => ({ nodes: props.nodes, wires: props.wires }));
const groups = computed(() => groupsOn(top.value, path.value));
const network = computed(() => networkAt(top.value, path.value));
/** The network shown, its nodes in the Tab order. */
const ordered = computed(() => ({
  ...network.value,
  nodes: inOrder(network.value.nodes, props.order),
}));
/** The name of the pane's container, which the list form's query asks the width of. */
const container = `node-editor-${useId().replace(/[^\w-]/g, '-')}`;
/** The value of a form's `data-editor-form`, where the editor has a list form. */
const formOf = (form: EditorForm) =>
  props.listBelow === undefined ? undefined : `${container}-${form}`;
const pane = useTemplateRef<HTMLElement>('pane');
const flowPane = useTemplateRef<HTMLElement>('flowPane');
const shown = useShownForm(useTemplateRef<HTMLElement>('list'));
const wireFrom = shallowRef<WireEnd>();
const { flow, toggle, measure, forget, ownPlace, apart } = useExpandInPlace(
  props,
  ordered,
  expanded,
  { selected, also, wireFrom },
);
const { dimensions, fitView, onPaneReady, setViewport, viewport, zoomIn, zoomOut } = useVueFlow();
const mapSize = computed(() =>
  dimensions.value.width < NARROW_PANE ? MAP_SIZE.narrow : MAP_SIZE.wide,
);

/** Fits the whole network in the pane, by the parent's layout where it gives one. */
function fit() {
  if (props.fitViewport === undefined) {
    void fitView();
    return;
  }
  void setViewport(props.fitViewport(dimensions.value));
}
onPaneReady(() => props.fitViewport !== undefined && fit());
watch(() => props.fitViewport, fit);
const { focusIn, focusOut, focusInList } = useFormFocus(pane, shown, formOf, fit);

const nodeOf = (id: string) => flow.value.holders.get(id)?.node;
const wiresTo = (to: WireEnd) =>
  flow.value.wires.filter(({ to: end }) => end.node === to.node && end.port === to.port);

/** Why a wire from `from` can't end at `to`, where it can't. */
function refused(from: WireEnd, to: WireEnd): string | undefined {
  if (from.node === to.node) {
    return 'A wire cannot end at the node it starts from.';
  }
  if (apart(from.node, to.node)) {
    return 'A wire cannot join nodes in different groups.';
  }
  if (wiresTo(to).some((wire) => wire.from.node === from.node && wire.from.port === from.port)) {
    return 'This wire is already there.';
  }
  return props.wireRefusal(from, to);
}

/** Ends the keyboard's wire at an input port, or takes off the wires there when none is started. */
function wireTo(to: WireEnd) {
  const from = wireFrom.value;
  wireFrom.value = undefined;
  if (from === undefined) {
    for (const wire of wiresTo(to)) {
      emit('disconnect', wire.id);
    }
    return;
  }
  emit('connect', { from, to });
}

/** Moves a node by a step of the keys. */
function moveBy(node: string, by: { x: number; y: number }) {
  const { x, y } = nodeOf(node)!.position;
  emit('move', node, { x: x + by.x, y: y + by.y });
}

/** Lets go of every node chosen besides `selected`. */
function letGoOfOthers() {
  if (also.value.length > 0) {
    also.value = [];
  }
}

/**
 * Chooses a node. With `more`, where the parent takes several, Shift-click or Command-click, Ctrl-click off the Mac, adds it to the nodes
 * chosen, or takes it back out. Otherwise, or across networks, the node alone is chosen.
 */
function choose(node: string, more: boolean) {
  const chosen = selected.value;
  const beside = more && props.chooseSeveral && chosen !== undefined && chosen !== node;
  if (!beside || apart(chosen, node)) {
    selected.value = node;
    letGoOfOthers();
    return;
  }
  also.value = also.value.includes(node)
    ? also.value.filter((other) => other !== node)
    : [...also.value, node];
}

/** Lets go of every chosen node, on a click on the empty pane. */
function letGo() {
  selected.value = undefined;
  letGoOfOthers();
}

/** Wires at a port: an input port ends the wire, and an output port starts it or cancels it. */
function wireAt(end: WireEnd, input: boolean) {
  if (input) {
    wireTo(end);
    return;
  }
  const started = wireFrom.value?.node === end.node && wireFrom.value.port === end.port;
  wireFrom.value = started ? undefined : end;
}

provide(editorContextKey, {
  get direction() {
    return props.direction;
  },
  get selected() {
    return selected.value;
  },
  get also() {
    return also.value;
  },
  get chooseSeveral() {
    return props.chooseSeveral;
  },
  get readOnly() {
    return props.readOnly;
  },
  get movable() {
    return props.movable;
  },
  get expandInPlace() {
    return props.expandInPlace;
  },
  get expanded() {
    return expanded.value;
  },
  get unwireRefusal() {
    return props.unwireRefusal;
  },
  wireFrom,
  refusal: (to) => refused(wireFrom.value!, to),
  wiredFrom: (to) => wiresTo(to).map((wire) => nodeOf(wire.from.node)!),
  select: choose,
  openGroup: (group) => (path.value = [...path.value, group]),
  toggle,
  measure,
  forget,
  runAction: (node) => emit('open', node),
  bypass: (node, bypassed) => emit('bypass', node, bypassed),
  display: (node) => emit('display', node),
  move: moveBy,
  wire: wireAt,
  bypassRow: (node: string, row: NodeRow) => emit('bypassRow', node, row.id, !row.bypassed),
  reorder: (node, rows) => emit('reorder', node, rows),
});

/**
 * Whether the editor takes a wire: one of the network's own, which Vue Flow checks again each time
 * the wires change, or one drawn with the pointer where the editor would take it by keys.
 */
const takes = (made: Connection) =>
  ('id' in made && flow.value.wires.some(({ id }) => id === made.id)) ||
  (props.readOnly === undefined &&
    refused(
      { node: made.source, port: made.sourceHandle! },
      { node: made.target, port: made.targetHandle! },
    ) === undefined);
/** Emits a wire drawn with the pointer, where the editor takes it. */
function connected(made: Connection) {
  if (takes(made)) {
    emit('connect', {
      from: { node: made.source, port: made.sourceHandle! },
      to: { node: made.target, port: made.targetHandle! },
    });
  }
}
const dragged = ({ node }: NodeDragEvent) => emit('move', node.id, ownPlace(node));

/** Goes back out to the network `depth` groups down, the top network at 0. */
function backTo(depth: number) {
  path.value = path.value.slice(0, depth);
}

/**
 * Fits a network that the person opens whole. The nodes of the one before leave the drawn nodes, so
 * the editor lets go of those chosen and ends a wire started at one.
 */
function opened() {
  fit();
  if (shown.value === 'list') {
    void nextTick(focusInList);
  }
}

/**
 * Zooms on a touchpad pinch off the Mac, where scroll pans. A pinch arrives as a wheel with Ctrl
 * held, which Vue Flow reads as a pinch only on the Mac, and pans with elsewhere.
 */
function pinched(event: WheelEvent) {
  if (!props.scrollPans || !event.ctrlKey || onMac()) {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  const box = flowPane.value!.getBoundingClientRect();
  void setViewport(
    pinchedAt(viewport.value, { x: event.clientX - box.left, y: event.clientY - box.top }, event, {
      min: props.minZoom,
      max: props.maxZoom,
    }),
  );
}
watch(() => path.value.join('/'), opened);

/** Ends a started wire on Escape, and keeps that Escape from closing anything else. */
function escaped(event: KeyboardEvent) {
  if (wireFrom.value !== undefined) {
    wireFrom.value = undefined;
    event.stopPropagation();
  }
}
</script>

<template>
  <div
    ref="pane"
    class="h-full w-full"
    :style="props.listBelow === undefined ? undefined : { container: `${container} / inline-size` }"
    data-node-editor
    @keydown.esc="escaped"
    @focusin="focusIn"
    @focusout="focusOut"
  >
    <component :is="'style'" v-if="props.listBelow !== undefined">{{
      listFormStyle(container, props.listBelow)
    }}</component>
    <div
      v-if="props.listBelow !== undefined"
      ref="list"
      class="flex h-full flex-col"
      :data-editor-form="formOf('list')"
    >
      <NodeEditorPath
        class="px-2 pt-2"
        data-list-path
        :root-label="props.rootLabel"
        :groups="groups"
        @back="backTo"
      />
      <NodeEditorList :nodes="ordered.nodes" :kinds="props.kinds" :order="props.order" />
    </div>
    <div
      ref="flowPane"
      class="h-full w-full"
      data-network
      :data-editor-form="formOf('network')"
      @wheel.capture="pinched"
    >
      <VueFlow
        :nodes="flow.nodes"
        :edges="flow.edges"
        :min-zoom="props.minZoom"
        :max-zoom="props.maxZoom"
        :nodes-draggable="props.readOnly === undefined && props.movable"
        :nodes-connectable="props.readOnly === undefined"
        :connection-mode="ConnectionMode.Strict"
        :connect-on-click="false"
        :is-valid-connection="takes"
        :elements-selectable="false"
        :nodes-focusable="false"
        :edges-focusable="false"
        :delete-key-code="null"
        :fit-view-on-init="props.fitViewport === undefined"
        :pan-on-scroll="props.scrollPans"
        @connect="connected"
        @node-drag-stop="dragged"
        @pane-click="letGo"
      >
        <template #node-editor="{ data }">
          <NodeEditorNode :node="data.node" :kind="data.kind" :grown="data.grown">
            <template v-if="$slots.node" #default="{ runAction, keydown }">
              <slot
                name="node"
                :node="data.node"
                :kind="data.kind"
                :run-action="runAction"
                :keydown="keydown"
              />
            </template>
            <template v-if="$slots.contents" #contents>
              <slot name="contents" :node="data.node" :kind="data.kind" />
            </template>
          </NodeEditorNode>
        </template>
        <Panel position="top-left">
          <NodeEditorPath :root-label="props.rootLabel" :groups="groups" @back="backTo" />
        </Panel>
        <Panel position="top-right" class="flex gap-1">
          <UButton
            icon="i-lucide-zoom-in"
            aria-label="Zoom in"
            title="Zooms in on the network"
            color="neutral"
            variant="outline"
            @click="zoomIn()"
          />
          <UButton
            icon="i-lucide-zoom-out"
            aria-label="Zoom out"
            title="Zooms out of the network"
            color="neutral"
            variant="outline"
            @click="zoomOut()"
          />
          <UButton
            icon="i-lucide-scan"
            aria-label="Fit the network"
            title="Fits the whole network on screen"
            color="neutral"
            variant="outline"
            @click="fit()"
          />
          <slot name="controls" />
        </Panel>
        <MiniMap
          pannable
          zoomable
          aria-label="Map of the whole network"
          :width="mapSize.width"
          :height="mapSize.height"
          class="border border-default bg-elevated!"
          node-color="var(--ui-bg-accented)"
          mask-color="color-mix(in oklab, var(--ui-bg) 60%, transparent)"
        />
      </VueFlow>
    </div>
  </div>
</template>

<style>
/* Vue Flow's own styles, which its nodes, wires and map need to draw. */
@import '@vue-flow/core/dist/style.css';
@import '@vue-flow/core/dist/theme-default.css';
@import '@vue-flow/minimap/dist/style.css';
</style>
