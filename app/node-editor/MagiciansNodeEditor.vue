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
 * the person's focus stays on the same node. With `stages`, the top network's nodes are the stages
 * of a process. Each is a frame in a row, in its own colour, with a fat arrow on to the next, and
 * the editor lays out the boxes in it. A step menu over the network goes to each stage, and marks
 * the one in the middle of the view. A node with `settings` shows them as a form in its box, and the
 * parent hears each value that the person changes. With `marked`, each row, heading and box shows
 * the marks of its options. Over stages, a press on a box's title zooms to it, and a press on
 * anything lights the path of what it is on, which the parent gives in `lit`. The rest fades. A second
 * press, the empty canvas or Escape puts the light out. The line at the foot says what the parent
 * gives in `says`. A node with `moves` has a grip, which moves it to one of the places that
 * `placesOf` gives.
 */
import { ConnectionMode, Panel, VueFlow, useVueFlow } from '@vue-flow/core';
import type {
  Connection,
  Dimensions,
  EdgeProps,
  NodeDragEvent,
  ViewportTransform,
} from '@vue-flow/core';
import { MiniMap } from '@vue-flow/minimap';
import {
  computed,
  h,
  markRaw,
  nextTick,
  provide,
  shallowRef,
  useId,
  useTemplateRef,
  watch,
} from 'vue';
import { editorContextKey } from './editor-context.ts';
import { useExpandInPlace } from './expand.ts';
import { useFormFocus } from './form-focus.ts';
import { listFormStyle, useShownForm } from './list-form.ts';
import type { EditorForm } from './list-form.ts';
import type { PlacedMove } from './move-place.ts';
import { useStageUse } from './stage-use.ts';
import {
  MAP_SIZE,
  NARROW_PANE,
  ZOOM_RANGE,
  groupsOn,
  holds,
  inOrder,
  networkAt,
  positionOf,
} from './network.ts';
import NodeEditorArrow from './NodeEditorArrow.vue';
import NodeEditorFrame from './NodeEditorFrame.vue';
import NodeEditorList from './NodeEditorList.vue';
import NodeEditorNode from './NodeEditorNode.vue';
import NodeEditorPath from './NodeEditorPath.vue';
import NodeEditorSlot from './NodeEditorSlot.vue';
import NodeEditorStages from './NodeEditorStages.vue';
import NodeEditorWire from './NodeEditorWire.vue';
import NodeEditorZoom from './NodeEditorZoom.vue';
import { usePaneGestures } from './pane-gestures.ts';
import { usePress } from './press.ts';
import type { DrawnWire } from './stage-layout.ts';
import { useFar, useStageView } from './stage-view.ts';
import { useTakenLayout } from './taken-layout.ts';
import { useWires } from './wires.ts';
import type {
  EditorNode,
  EditorWire,
  LitPath,
  MovePlace,
  NetworkDirection,
  NodeKind,
  NodeRow,
  WireEnd,
} from './types.ts';

/**
 * How a wire over stages draws. A slot of Vue Flow's would draw each wire anew with the editor. Vue
 * changes the props of such a component in place, so the wire takes a new object.
 */
const EDGE_TYPES = {
  wire: markRaw((wire: EdgeProps<DrawnWire>) => h(NodeEditorWire, { wire: { ...wire } })),
};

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
    /**
     * Whether the top network's nodes are stages. Each group is then a frame, open while
     * `expanded` holds its id, and its nodes flow down the columns that they name. Scroll pans,
     * and no node moves freely. Below half size, each box shows only its title.
     */
    stages?: boolean;
    /**
     * What the count of the marks says after its number, such as `not full`. With it, each row and
     * each choice shows the mark of its option, and each heading and each box how many it holds.
     */
    marked?: string;
    /**
     * What joins the thing that the person pressed, over stages. The parent gives it for `selected`
     * and `item`, and none while nothing is pressed.
     */
    lit?: LitPath;
    /** What the line at the foot of the network says, such as what the last press did. */
    says?: string;
    /** The places that a node with `moves` can move to, over stages, in the order of the arrow keys. */
    placesOf?: (node: string) => MovePlace[];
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
    stages: false,
    marked: undefined,
    lit: undefined,
    says: '',
    placesOf: () => [],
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
/** The row or the item in the chosen node that the person pressed, over stages, or none for the node. */
const item = defineModel<string | undefined>('item');
/** The other nodes chosen with Shift-click or Command-click, Ctrl-click off the Mac, besides `selected`, in the order they were chosen. */
const also = defineModel<string[]>('also', { default: () => [] });
/** The ids of the group nodes open, from the top network down. */
const path = defineModel<string[]>('path', { default: () => [] });
/** The ids of the groups expanded in place, where `expandInPlace` is on, or of the open frames. */
const expanded = defineModel<string[]>('expanded', { default: () => [] });
const emit = defineEmits<{
  bypass: [node: string, bypassed: boolean];
  display: [node: string];
  move: [node: string, position: { x: number; y: number }];
  connect: [wire: Omit<EditorWire, 'id'>];
  disconnect: [wire: string];
  bypassRow: [node: string, row: string, bypassed: boolean];
  reorder: [node: string, rows: string[]];
  /** The person gave one of a node's settings another value, by its property. */
  setting: [node: string, name: string, value: unknown];
  /** The person gave one of the settings of a row of a list node another value. */
  rowSetting: [node: string, row: string, name: string, value: unknown];
  /** The person removed a node that has a Remove button. */
  remove: [node: string];
  /** The person ran the action of a node that has one, which its `opens` says. */
  open: [node: string];
  /**
   * The person moved a node to one of its places, by the place's id. The node stays there until the
   * parent gives new `nodes`. To refuse the move, it gives new ones with the node where it was.
   */
  place: [node: string, place: string];
  /** The person pressed one of the add buttons of a node, by the button's id. */
  add: [node: string, button: string];
  /** The person asked for the nodes of a frame in their own order. */
  putInOrder: [frame: string];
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
const { dimensions, fitView, onPaneReady, setViewport, viewport, zoomIn, zoomOut } = useVueFlow();
const far = useFar(props);
/** The box that the person moves by its grip, at the place where it would land. */
const placed = shallowRef<PlacedMove>();
const { flow, toggle, measure, forget, ownPlace, apart, ...drawn } = useExpandInPlace(
  props,
  ordered,
  expanded,
  { selected, item, also, wireFrom },
  far,
  placed,
);
useTakenLayout(flow);
const view = useStageView(props, drawn, flowPane);
const { pinched, tabbed } = usePaneGestures(props, flowPane, view.zoomByWheel);
/** Whether scroll pans the network, which it always does over stages. */
const pans = computed(() => props.scrollPans || props.stages);
/** Whether the person can place each node. The editor lays out the nodes of a stage. */
const placeable = computed(() => props.movable && !props.stages);
const mapSize = computed(() =>
  dimensions.value.width < NARROW_PANE ? MAP_SIZE.narrow : MAP_SIZE.wide,
);

/** Fits the whole network in the pane, by the parent's layout where it gives one. */
function fit() {
  if (props.stages) {
    view.showEvery();
    return;
  }
  if (props.fitViewport === undefined) {
    void fitView();
    return;
  }
  void setViewport(props.fitViewport(dimensions.value));
}
onPaneReady(() => (props.stages || props.fitViewport !== undefined) && fit());
watch(() => props.fitViewport, fit);
const { focusIn, focusOut, focusInList, removes } = useFormFocus(
  pane,
  shown,
  formOf,
  fit,
  far,
  () => [...flow.value.holders.keys()],
);
const { pressed, afterPress } = usePress();

const nodeOf = (id: string) => flow.value.holders.get(id)?.node;
const { line, letGo, choose, clicked, escaped, shared } = useStageUse(
  props,
  { selected, item, also, wireFrom, placed },
  { far, nodeOf, apart, rectAt: drawn.staged.rectAt, flow, pane: flowPane },
  {
    /** Shows a box at a size to read, where the network shows. */
    showBox: (box) => shown.value !== 'list' && view.showBox(box),
    place: (node, place) => emit('place', node, place),
    change: {
      add: (node, button) => emit('add', node, button),
      putInOrder: (frame) => emit('putInOrder', frame),
      remove(node) {
        removes(node);
        emit('remove', node);
      },
    },
  },
);
const { wiresTo, refused, wireAt, takes, connected } = useWires(props, flow, apart, wireFrom, {
  connect: (wire) => emit('connect', wire),
  disconnect: (wire) => emit('disconnect', wire),
});

/** Moves a node by a step of the keys. */
function moveBy(node: string, by: { x: number; y: number }) {
  const { x, y } = positionOf(nodeOf(node)!);
  emit('move', node, { x: x + by.x, y: y + by.y });
}

provide(editorContextKey, {
  get direction() {
    return props.direction;
  },
  get selected() {
    return selected.value;
  },
  get stages() {
    return props.stages;
  },
  get carried() {
    return placed.value?.carried === true ? placed.value.node : undefined;
  },
  ...shared,
  get given() {
    return props.nodes;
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
    return placeable.value;
  },
  get expandInPlace() {
    return props.expandInPlace || props.stages;
  },
  get far() {
    return far.value;
  },
  get expanded() {
    return expanded.value;
  },
  get marked() {
    return props.marked;
  },
  get unwireRefusal() {
    return props.unwireRefusal;
  },
  wireFrom,
  refusal: (to) => refused(wireFrom.value!, to),
  wiredFrom: (to) => wiresTo(to).map((wire) => nodeOf(wire.from.node)!),
  select: choose,
  openGroup: (group) => (path.value = [...path.value, group]),
  goTo: view.goTo,
  toggle,
  measure,
  forget,
  runAction: (node) => emit('open', node),
  bypass: (node, bypassed) => emit('bypass', node, bypassed),
  display: (node) => emit('display', node),
  move: moveBy,
  wire: wireAt,
  bypassRow: (node: string, row: NodeRow) => emit('bypassRow', node, row.id, !row.bypassed),
  set({ node, row, name, value }) {
    // A box that goes away tells of what the person typed, and its node can be gone too.
    if (!holds(props.nodes, node)) {
      return;
    }
    if (row === undefined) {
      emit('setting', node, name, value);
    } else {
      emit('rowSetting', node, row, name, value);
    }
  },
  afterPress,
  reorder: (node, rows) => emit('reorder', node, rows),
});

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

watch(() => path.value.join('/'), opened);
</script>

<template>
  <div
    ref="pane"
    class="relative h-full w-full"
    :data-lit="props.lit !== undefined || undefined"
    :style="props.listBelow === undefined ? undefined : { container: `${container} / inline-size` }"
    data-node-editor
    @keydown.esc="escaped"
    @focusin="focusIn"
    @pointerdown.capture="pressed"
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
      class="flex h-full w-full flex-col"
      data-network
      :data-editor-form="formOf('network')"
      @wheel.capture="pinched"
    >
      <NodeEditorStages
        v-if="props.stages"
        :label="props.rootLabel"
        :stages="ordered.nodes"
        :at="view.at.value"
        @every="view.showEvery"
        @go="view.showTop"
      >
        <NodeEditorZoom :fits="false" @in="view.zoomByButton(true)" @out="view.zoomByButton(false)">
          <slot name="controls" />
        </NodeEditorZoom>
      </NodeEditorStages>
      <div
        ref="flowPane"
        class="min-h-0 flex-1"
        :class="{ 'staged-network': props.stages, 'network-moving': placed?.carried }"
        :style="{ '--zoom': viewport.zoom }"
        @keyup.tab="tabbed"
        @click="clicked"
      >
        <VueFlow
          :nodes="flow.nodes"
          :edges="flow.edges"
          :edge-types="EDGE_TYPES"
          :min-zoom="props.minZoom"
          :max-zoom="props.maxZoom"
          :nodes-draggable="props.readOnly === undefined && placeable"
          :nodes-connectable="props.readOnly === undefined"
          :connection-mode="ConnectionMode.Strict"
          :connect-on-click="false"
          :is-valid-connection="takes"
          :elements-selectable="false"
          :nodes-focusable="false"
          :edges-focusable="false"
          :delete-key-code="null"
          :fit-view-on-init="props.fitViewport === undefined && !props.stages"
          :pan-on-scroll="pans"
          :zoom-on-double-click="!props.stages"
          @connect="connected"
          @node-drag-stop="dragged"
          @pane-click="letGo"
        >
          <template #node-editor="{ data }">
            <NodeEditorSlot :node="data.node.id" :colour="data.staged?.colour" />
            <!-- A node with slots draws again with every other, so it gets none that are empty. -->
            <NodeEditorNode
              v-if="!$slots.node && !$slots.contents"
              :node="data.node"
              :kind="data.kind"
              :grown="data.grown"
              :staged="data.staged"
            />
            <NodeEditorNode
              v-else
              :node="data.node"
              :kind="data.kind"
              :grown="data.grown"
              :staged="data.staged"
            >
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
          <template #node-frame="{ data }">
            <NodeEditorFrame :node="data.node" :kind="data.kind" :look="data.staged" />
          </template>
          <template #node-arrow="{ data }">
            <NodeEditorArrow :next="data.staged.next" :look="data.staged" />
          </template>
          <Panel v-if="!props.stages" position="top-left">
            <NodeEditorPath :root-label="props.rootLabel" :groups="groups" @back="backTo" />
          </Panel>
          <Panel v-if="!props.stages" position="top-right">
            <NodeEditorZoom fits @in="zoomIn()" @out="zoomOut()" @fit="fit()">
              <slot name="controls" />
            </NodeEditorZoom>
          </Panel>
          <MiniMap
            v-if="!props.stages"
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
    <p
      role="status"
      class="pointer-events-none absolute start-3 bottom-3 max-w-[calc(100%-1.5rem)] rounded-md border border-default bg-elevated px-3 py-1.5 text-sm text-default"
      :class="{ 'sr-only': line.words === '' }"
      data-line
    >
      <span :key="line.time">{{ line.words }}</span>
    </p>
  </div>
</template>

<style>
/* Vue Flow's own styles, which its nodes, wires and map need to draw. */
@import '@vue-flow/core/dist/style.css';
@import '@vue-flow/core/dist/theme-default.css';
@import '@vue-flow/minimap/dist/style.css';

/* A wire of a stage keeps its width on the screen, so it shows zoomed out too. */
.staged-network .vue-flow__edge-path {
  vector-effect: non-scaling-stroke;
  stroke-width: 2;
}
/* What a wire says stands over the wire, and grows as the network zooms out. */
.staged-network .vue-flow__edge-textbg {
  display: none;
}
.staged-network .vue-flow__edge-text {
  font-size: min(0.75rem / var(--zoom), 1.5rem);
  fill: var(--ui-text-toned);
  stroke: var(--ui-bg);
  stroke-width: 0.25em;
  paint-order: stroke;
  translate: 0 -0.8em;
}

/* What the lit path leaves out fades. What has the keyboard's focus stays clear. */
[data-lit] [data-node]:not([data-on], :has(:focus-visible)),
[data-lit] [data-in-part] [data-item]:not([data-on], :has(:focus-visible), :focus-visible),
[data-lit] [data-frame]:not([data-on]) > .stage-heading:not(:has(:focus-visible)),
[data-lit] .stage-arrow:not(:focus-visible) {
  opacity: 0.3;
}
[data-lit] [data-wire]:not([data-on]) {
  opacity: 0.15;
}
[data-lit] [data-wire][data-on] .vue-flow__edge-path {
  stroke-width: 3;
}

/* The node that the person carries follows the pointer, and the others make room for it. */
.staged-network .carried-node {
  translate: var(--carried-x, 0) var(--carried-y, 0);
}
.staged-network .carried-node [data-node] {
  box-shadow: 0 0.75rem 2rem rgb(0 0 0 / 0.35);
  opacity: 1;
}
@media (prefers-reduced-motion: no-preference) {
  .network-moving .vue-flow__node:not(.carried-node) {
    transition: transform 0.16s;
  }
}
</style>
