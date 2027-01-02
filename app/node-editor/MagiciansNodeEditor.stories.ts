import UButton from '@nuxt/ui/components/Button.vue';
import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { getViewportForBounds } from '@xyflow/vue';
import type { Dimensions } from '@xyflow/vue';
import { computed, shallowRef, watchEffect } from 'vue';
import type { ShallowRef } from 'vue';
import type { Mark } from '../jsonforms/row.ts';
import MagiciansNativeCheckbox from '../native-controls/MagiciansNativeCheckbox.vue';
import MagiciansNodeEditor from './MagiciansNodeEditor.vue';
import { FIT_OPTIONS, networkAt, positionOf } from './network.ts';
import { countMarks } from './settings-form.ts';
import type { EditorNode, EditorWire, NetworkDirection, NodeKind, NodeSettings } from './types.ts';

const port = (id: string, label: string) => ({ id, label });
const KINDS: NodeKind[] = [
  {
    id: 'source',
    label: 'Source',
    form: 'step',
    inputs: [],
    outputs: [port('out', 'Output')],
    flags: true,
  },
  {
    id: 'step',
    label: 'Step',
    form: 'step',
    inputs: [port('in', 'Input')],
    outputs: [port('out', 'Output')],
    flags: true,
  },
  {
    id: 'merge',
    label: 'Merge',
    form: 'step',
    inputs: [port('in', 'Inputs')],
    outputs: [port('out', 'Output')],
    flags: true,
  },
  {
    id: 'group',
    label: 'Group',
    form: 'group',
    inputs: [port('in', 'Input')],
    outputs: [port('out', 'Output')],
    flags: true,
  },
  {
    id: 'list',
    label: 'List',
    form: 'list',
    inputs: [port('in', 'Input')],
    outputs: [port('out', 'Output')],
    flags: true,
  },
];

const node = (
  id: string,
  kind: string,
  label: string,
  x: number,
  y: number,
  more: Partial<EditorNode> = {},
): EditorNode => ({
  id,
  kind,
  label,
  position: { x, y },
  bypassed: false,
  displayed: false,
  ...more,
});
const wire = (from: string, to: string): EditorWire => ({
  id: `${from}-${to}`,
  from: { node: from, port: 'out' },
  to: { node: to, port: 'in' },
});

const NODES: EditorNode[] = [
  node('source', 'source', 'Source', 0, 120, {
    detail: 'Folder docs/, 29 files',
    bypassUnavailable: 'The compile always reads its source.',
  }),
  node('contents', 'step', 'Contents', 260, 120, { detail: 'Draft, no filter' }),
  node('heading', 'step', 'Heading', 520, 0, { detail: 'Title only, 4 documents' }),
  node('section', 'step', 'Section', 520, 120, { detail: 'Title and text, 22 documents' }),
  node('code', 'step', 'Code sample', 520, 240, { detail: 'As-Is, 3 documents' }),
  node('styles', 'merge', 'Styles', 780, 120, {
    detail: '9 styles in use',
    displayed: true,
    mark: 'Out of the usual order',
  }),
  node('options', 'group', 'Options', 1040, 120, {
    detail: '3 steps',
    nodes: [
      node('comments', 'step', 'Remove comments', 0, 0),
      node('annotations', 'step', 'Remove annotations', 260, 0, { bypassed: true }),
      node('struck', 'step', 'Delete struck-through', 520, 0),
    ],
    wires: [wire('comments', 'annotations'), wire('annotations', 'struck')],
  }),
  node('replacements', 'list', 'Replacements', 1300, 120, {
    detail: '3 rows',
    rows: [
      { id: 'copyright', label: '(c) → ©', bypassed: false },
      { id: 'version', label: 'TRUNK_VERSION → 0.4.1', bypassed: false },
      { id: 'spaces', label: 'Trailing spaces → nothing', bypassed: true },
    ],
  }),
  node('write', 'step', 'Write', 1560, 120, { detail: 'Many files, 12' }),
  node('lint', 'step', 'Lint', 1820, 120, { detail: 'markdownlint' }),
  node('report', 'step', 'Report', 2080, 240, { detail: 'notify-failure' }),
];
const WIRES: EditorWire[] = [
  wire('source', 'contents'),
  wire('contents', 'heading'),
  wire('contents', 'section'),
  wire('contents', 'code'),
  wire('heading', 'styles'),
  wire('section', 'styles'),
  wire('code', 'styles'),
  wire('styles', 'options'),
  wire('options', 'replacements'),
  wire('replacements', 'write'),
  wire('write', 'lint'),
  { ...wire('lint', 'report'), label: 'On failure' },
];

/** Every node of the network, its groups' included. */
function everyNode(nodes: EditorNode[]): EditorNode[] {
  return nodes.flatMap((each) => [each, ...everyNode(each.nodes ?? [])]);
}

/** The network as the story holds it, which each change the editor emits replaces. */
interface Held {
  nodes: ShallowRef<EditorNode[]>;
  wires: ShallowRef<EditorWire[]>;
}

/** Applies a change to one node, wherever it is, and leaves the rest. */
function changed(
  list: EditorNode[],
  id: string,
  to: (each: EditorNode) => EditorNode,
): EditorNode[] {
  return list.map((each) =>
    each.id !== id && each.nodes
      ? { ...each, nodes: changed(each.nodes, id, to) }
      : each.id === id
        ? to(each)
        : each,
  );
}

/** Applies a change to the wires of the group that holds them, or to the top network's. */
function rewired(
  held: Held,
  group: EditorNode | undefined,
  to: (list: EditorWire[]) => EditorWire[],
) {
  if (group === undefined) {
    held.wires.value = to(held.wires.value);
    return;
  }
  held.nodes.value = changed(held.nodes.value, group.id, (each) => ({
    ...each,
    wires: to(each.wires ?? []),
  }));
}

/** Makes the displayed node the only one displayed in its network. */
function displayed(held: Held, path: string[], id: string) {
  const { nodes } = networkAt({ nodes: held.nodes.value, wires: held.wires.value }, path);
  for (const each of nodes) {
    held.nodes.value = changed(held.nodes.value, each.id, (one) => ({
      ...one,
      displayed: one.id === id,
    }));
  }
}

const meta: Meta<typeof MagiciansNodeEditor> = {
  title: 'Node editor/MagiciansNodeEditor',
  component: MagiciansNodeEditor,
};
export default meta;

/**
 * A network that a compile could run through, with an inspector beside it that names the chosen
 * node. Each flag, drag, wire and row move changes the network, as a parent applies the changes
 * the editor emits. Options is a group, which its corner button opens, and Replacements is a list.
 * Source can't be bypassed, and says why. The wire from Lint to Report says when it carries on.
 * Shift-click or Command-click, Ctrl-click off the Mac, chooses more nodes, and the inspector names them too.
 */
export const Main: StoryObj<typeof MagiciansNodeEditor> = {
  args: {
    nodes: NODES,
    wires: WIRES,
    kinds: KINDS,
    rootLabel: 'Network',
    direction: 'right',
    readOnly: undefined,
    movable: true,
    chooseSeveral: true,
    scrollPans: false,
    expandInPlace: false,
    listBelow: undefined,
  },
  render: (args) => ({
    components: { MagiciansNodeEditor },
    setup() {
      const nodes = shallowRef(args.nodes);
      const wires = shallowRef(args.wires);
      watchEffect(() => (nodes.value = args.nodes));
      watchEffect(() => (wires.value = args.wires));
      const selected = shallowRef<string>();
      const also = shallowRef<string[]>([]);
      const path = shallowRef<string[]>([]);
      const held = { nodes, wires };
      const all = computed(() => everyNode(nodes.value));
      const chosen = computed(() => all.value.find(({ id }) => id === selected.value));
      const others = computed(() =>
        also.value.map((id) => all.value.find((each) => each.id === id)!.label).join(', '),
      );
      const change = (id: string, to: (each: EditorNode) => EditorNode) =>
        (nodes.value = changed(nodes.value, id, to));
      const groupOf = (id: string) =>
        all.value.find((each) => each.nodes?.some((inner) => inner.id === id));
      return {
        args,
        nodes,
        wires,
        selected,
        also,
        path,
        chosen,
        others,
        bypass: (id: string, bypassed: boolean) => change(id, (each) => ({ ...each, bypassed })),
        display: (id: string) => displayed(held, path.value, id),
        move: (id: string, position: { x: number; y: number }) =>
          change(id, (each) => ({ ...each, position })),
        connect: (made: Omit<EditorWire, 'id'>) =>
          rewired(held, groupOf(made.to.node), (list) => [
            ...list,
            { ...made, id: `${made.from.node}-${made.to.node}` },
          ]),
        disconnect: (id: string) =>
          rewired(
            held,
            all.value.find((each) => each.wires?.some((one) => one.id === id)),
            (list) => list.filter((one) => one.id !== id),
          ),
        bypassRow: (id: string, row: string, bypassed: boolean) =>
          change(id, (each) => ({
            ...each,
            rows: each.rows!.map((one) => (one.id === row ? { ...one, bypassed } : one)),
          })),
        reorder: (id: string, rows: string[]) =>
          change(id, (each) => ({
            ...each,
            rows: rows.map((one) => each.rows!.find(({ id: kept }) => kept === one)!),
          })),
      };
    },
    template: `
      <div class="flex h-[36rem] border border-default">
        <div class="min-w-0 flex-1">
          <MagiciansNodeEditor
            v-bind="args"
            v-model:selected="selected"
            v-model:also="also"
            v-model:path="path"
            :nodes="nodes"
            :wires="wires"
            @bypass="bypass"
            @display="display"
            @move="move"
            @connect="connect"
            @disconnect="disconnect"
            @bypass-row="bypassRow"
            @reorder="reorder"
          />
        </div>
        <aside class="w-64 border-l border-default p-4 text-sm" aria-label="Inspector">
          <p class="font-semibold">{{ chosen ? chosen.label : 'No node chosen' }}</p>
          <p v-if="chosen?.detail" class="text-muted">{{ chosen.detail }}</p>
          <p v-if="others" class="text-muted">Also chosen: {{ others }}</p>
        </aside>
      </div>
    `,
  }),
};

/** The documents that each section type's branch holds, which the story draws under its node. */
const HOLDS: Record<string, string[]> = {
  heading: ['Install', 'Use', 'Reference'],
  section: ['Before you start', 'First steps'],
  code: ['An example config'],
};

/**
 * The same network, with the documents each branch holds under its node, in the editor's
 * `contents` slot. The node keeps its own label and flags above them.
 */
export const WithContents: StoryObj = {
  render: () => ({
    components: { MagiciansNodeEditor },
    setup: () => ({ kinds: KINDS, nodes: NODES, wires: WIRES, holds: HOLDS }),
    template: `
      <div class="h-[36rem] border border-default">
        <MagiciansNodeEditor :nodes="nodes" :wires="wires" :kinds="kinds" root-label="Network">
          <template #contents="{ node }">
            <ul v-if="holds[node.id]" class="px-2 py-1 text-xs">
              <li v-for="title in holds[node.id]" :key="title" class="truncate" :title="title">
                {{ title }}
              </li>
            </ul>
          </template>
        </MagiciansNodeEditor>
      </div>
    `,
  }),
};

/** A plan of tasks that its app lays out, top to bottom: each task sits below what it waits on. */
const TASK: NodeKind = {
  id: 'task',
  label: 'Task',
  form: 'step',
  inputs: [port('top', 'Top')],
  outputs: [port('bottom', 'Bottom')],
  flags: false,
};
/** The size the app draws each task at, which it lays the plan out by. */
const TASK_SIZE = { width: 224, height: 64 };
const task = (id: string, label: string, x: number, y: number, more: Partial<EditorNode> = {}) =>
  node(id, 'task', label, x, y, more);
const TASKS: EditorNode[] = [
  task('design', 'Design the form', 120, 0),
  task('build', 'Build the form', 0, 120),
  task('copy', 'Write the copy', 240, 120),
  task('old', 'Old survey', 480, 120, {
    muted: true,
    unavailable: 'This task is dropped, so it is read only.',
  }),
  task('launch', 'Launch', 120, 240),
];
const later = (from: string, to: string, muted = false): EditorWire => ({
  id: `${from}-${to}`,
  from: { node: from, port: 'bottom' },
  to: { node: to, port: 'top' },
  muted,
});
const PLAN: EditorWire[] = [
  later('design', 'build'),
  later('design', 'copy'),
  later('design', 'old', true),
  later('build', 'launch'),
  later('copy', 'launch'),
];

/** The viewport that fits the whole plan by its own layout, with no measured nodes. */
function fitPlan({ width, height }: Dimensions) {
  const xs = TASKS.map((each) => positionOf(each).x);
  const ys = TASKS.map((each) => positionOf(each).y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const bounds = {
    x,
    y,
    width: Math.max(...xs) + TASK_SIZE.width - x,
    height: Math.max(...ys) + TASK_SIZE.height - y,
  };
  return getViewportForBounds(bounds, width, height, 0.1, 2, FIT_OPTIONS.padding);
}

/**
 * A plan its app lays out and draws: each task is a link of the app's own, and the editor draws
 * its ports. The tasks stay where the app put them, and the plan zooms out further than the
 * editor's own range. The app fits it by its layout, and adds a control after the zoom buttons.
 * A dropped task and its wire draw muted. A press on a top port takes off no wire, and says why.
 */
export const LaidOutByItsApp: StoryObj = {
  render: () => ({
    components: { MagiciansNodeEditor, UButton },
    setup: () => ({
      kinds: [TASK],
      nodes: TASKS,
      wires: PLAN,
      size: TASK_SIZE,
      fit: fitPlan,
      tall: shallowRef(false),
    }),
    template: `
      <div class="border border-default" :class="tall ? 'h-[48rem]' : 'h-[36rem]'">
        <MagiciansNodeEditor
          :nodes="nodes"
          :wires="wires"
          :kinds="kinds"
          root-label="Plan"
          direction="down"
          :movable="false"
          :min-zoom="0.1"
          :max-zoom="2"
          :fit-viewport="fit"
          unwire-refusal="A task's own page removes what it waits on."
        >
          <template #node="{ node }">
            <a
              :href="'#' + node.id"
              :title="node.label"
              class="flex items-center rounded-md border border-default bg-default px-3 text-sm"
              :style="{ width: size.width + 'px', height: size.height + 'px' }"
            >
              {{ node.label }}
            </a>
          </template>
          <template #controls>
            <UButton
              icon="i-lucide-unfold-vertical"
              aria-label="Taller"
              title="Makes the plan taller"
              color="neutral"
              variant="outline"
              @click="tall = !tall"
            />
          </template>
        </MagiciansNodeEditor>
      </div>
    `,
  }),
};

/** A section of a site that its explorer opens, drawn top to bottom. */
const SECTION: NodeKind = {
  id: 'section',
  label: 'Section',
  form: 'step',
  inputs: [port('top', 'Top')],
  outputs: [port('bottom', 'Bottom')],
  flags: false,
};
/** A stage of the build, which holds its steps. */
const STAGE: NodeKind = { ...SECTION, id: 'stage', label: 'Stage', form: 'group' };
const section = (id: string, label: string, x: number, y: number, width?: number) =>
  node(id, 'section', label, x, y, { width, opens: `Opens ${label} in a tab` });
const SECTIONS: EditorNode[] = [
  section('sources', 'Disparate sources', 0, 0, 20),
  section('project', 'The grimspec project', 40, 160),
  {
    ...section('compile', 'The compile', 40, 320),
    kind: 'stage',
    nodes: [
      section('read', 'Read the source', 0, 0),
      section('render', 'Render', 0, 160),
      section('write', 'Write the files', 0, 320),
    ],
    wires: [later('read', 'render'), later('render', 'write')],
  },
  section('blueprints', 'Markdown blueprints', 40, 480, 16),
  section('review', 'Code review for docs', 40, 640),
  section('why', 'Why one source', 400, 160),
];
const STORY_ORDER = ['sources', 'project', 'why', 'compile', 'blueprints', 'review'];
const NEXT: EditorWire[] = [
  later('sources', 'project'),
  later('project', 'compile'),
  later('compile', 'blueprints'),
  later('blueprints', 'review'),
];

/**
 * A network that a visitor explores, as a site's landing draws it, read only. Scroll pans it, and a
 * touchpad pinch or Command-scroll, Ctrl-scroll off the Mac, zooms it. Two nodes take widths of
 * their own. Tab moves from node to node in the story's order, with Why one source beside the step
 * it explains, and Enter runs a node's action. Drag the frame's corner narrower than 40rem, and the
 * network shows as a list of its nodes in the same order, each with its action. The compile is a
 * group, which opens from the list too.
 */
export const Explorer: StoryObj = {
  render: () => ({
    components: { MagiciansNodeEditor },
    setup() {
      const selected = shallowRef<string>();
      const opened = shallowRef<string>();
      const path = shallowRef<string[]>([]);
      const all = SECTIONS.flatMap((each) => [each, ...(each.nodes ?? [])]);
      return {
        kinds: [SECTION, STAGE],
        nodes: SECTIONS,
        wires: NEXT,
        order: STORY_ORDER,
        selected,
        opened,
        path,
        open: (id: string) => (opened.value = all.find((each) => each.id === id)!.label),
      };
    },
    template: `
      <div class="flex h-[36rem] w-[56rem] max-w-full resize-x overflow-auto border border-default">
        <div class="min-w-0 flex-1">
          <MagiciansNodeEditor
            v-model:selected="selected"
            v-model:path="path"
            :nodes="nodes"
            :wires="wires"
            :kinds="kinds"
            :order="order"
            :list-below="40"
            scroll-pans
            read-only="The landing shows the network to explore, not to change."
            direction="down"
            root-label="Landing"
            @open="open"
          />
        </div>
        <aside class="w-48 shrink-0 border-l border-default p-4 text-sm" aria-label="Opened">
          <p>{{ opened ? 'Opened ' + opened : 'Nothing opened yet' }}</p>
        </aside>
      </div>
    `,
  }),
};

/** Two nodes with a view: one that the person plays with, and one that keeps still. */
const VIEWED: EditorNode[] = [
  node('dial', 'step', 'Dial', 0, 0, { detail: 'Plays', plays: true }),
  node('text', 'step', 'Text', 280, 0, { detail: 'Keeps still', viewListed: true }),
];

/**
 * Nodes with a view of what they open, which the app draws in the `view` slot. Dial plays: each press
 * of its button turns it, and neither chooses the node nor moves it. The line under the network
 * counts what the app hears. Text keeps still, so a drag there moves its node. In a window narrower
 * than 30rem the nodes are a list, where only Text shows its view.
 */
export const WithViews: StoryObj = {
  render: () => ({
    components: { MagiciansNodeEditor },
    setup() {
      const nodes = shallowRef(VIEWED);
      const plays = shallowRef(0);
      return {
        kinds: KINDS,
        nodes,
        plays,
        selected: shallowRef<string>(),
        move: (id: string, position: { x: number; y: number }) =>
          (nodes.value = changed(nodes.value, id, (each) => ({ ...each, position }))),
      };
    },
    template: `
      <div class="h-[24rem] border border-default">
        <MagiciansNodeEditor
          v-model:selected="selected"
          :nodes="nodes"
          :wires="[]"
          :kinds="kinds"
          root-label="Network"
          :list-below="30"
          @move="move"
          @play="plays += 1"
        >
          <template #view="{ node }">
            <button
              v-if="node.id === 'dial'"
              type="button"
              class="block w-full p-4 text-center text-2xl"
              title="Turns the dial by a quarter"
              aria-label="Turn the dial"
            >
              <span class="inline-block" :style="{ rotate: plays * 90 + 'deg' }">&uarr;</span>
            </button>
            <p v-else class="p-2 text-xs">A few lines of the page that the node opens.</p>
          </template>
        </MagiciansNodeEditor>
      </div>
      <p class="p-2 text-sm">Presses in the view: {{ plays }}</p>
    `,
  }),
};

/** Two nodes with the same view, where only the first keeps its card at one size. */
const SIZED: EditorNode[] = [
  node('one', 'step', 'One size', 0, 0, { width: 14, height: 8 }),
  node('grows', 'step', 'As high as its view', 320, 0, { width: 14 }),
];

/**
 * Fixed places and fixed sizes, which are two options. With `movable` off, no node moves, by drag or
 * by Alt with an arrow key. One size has a `height` of its own, so More lines fills it and never grows
 * it. The other card grows with each line.
 */
export const FixedPlacesAndSizes: StoryObj = {
  render: () => ({
    components: { MagiciansNodeEditor },
    setup: () => ({ kinds: KINDS, nodes: SIZED, lines: shallowRef(1) }),
    template: `
      <div class="h-[24rem] border border-default">
        <MagiciansNodeEditor
          :nodes="nodes"
          :wires="[]"
          :kinds="kinds"
          :movable="false"
          root-label="Network"
        >
          <template #view>
            <p v-for="line in lines" :key="line" class="px-2 text-sm">Line {{ line }}</p>
          </template>
        </MagiciansNodeEditor>
      </div>
      <button
        type="button"
        class="m-2 rounded-md border border-default px-2 py-1 text-sm"
        title="Adds a line to the view of each node"
        @click="lines += 1"
      >
        More lines
      </button>
    `,
  }),
};

/** A build that runs top to bottom, whose compile is a group that expands in place. */
const BUILD: EditorNode[] = [
  node('sources', 'source', 'Sources', 0, 0, { detail: 'Scrivener, Markdown, code' }),
  node('compile', 'group', 'Compile', 0, 140, {
    detail: '3 steps',
    nodes: [
      node('format', 'step', 'Format', 0, 0, { detail: 'Build hooks' }),
      node('render', 'step', 'Render', 0, 120, { detail: 'Build pipeline' }),
      node('map', 'step', 'Map', 0, 240, { detail: 'By the TargetFile field' }),
    ],
    wires: [wire('format', 'render'), wire('render', 'map')],
  }),
  node('explains', 'step', 'How a compile runs', 280, 140, { detail: 'Beside the compile' }),
  node('blueprints', 'step', 'Markdown', 0, 280, { detail: 'README.md, AGENTS.md, SKILL.md' }),
  node('review', 'step', 'Code review', 0, 420, { detail: 'Of the docs' }),
];
const BUILT: EditorWire[] = [
  wire('sources', 'compile'),
  wire('compile', 'blueprints'),
  wire('blueprints', 'review'),
];
/** The build's Tab order: the compile, its steps in the order they run, then the node beside it. */
const BUILD_ORDER = ['sources', 'compile', 'format', 'render', 'map', 'explains', 'blueprints'];

/**
 * A build where a group expands in place. The button in the corner of Compile grows its card to
 * show the steps it holds, and the nodes below it move down, out of its way, while the node beside
 * it moves right. The same button collapses it back to one node. Drag a step, or move it with Alt
 * and an arrow key, and it keeps its place in the card, which grows past its left or top edge.
 * Tab moves from Compile through its steps, then on to the node beside it. Drag the frame's corner
 * narrower than 40rem, and the same button lists the steps under Compile, indented.
 */
export const ExpandsInPlace: StoryObj = {
  render: () => ({
    components: { MagiciansNodeEditor },
    setup() {
      const nodes = shallowRef(BUILD);
      return {
        kinds: KINDS,
        nodes,
        wires: BUILT,
        selected: shallowRef<string>(),
        expanded: shallowRef<string[]>([]),
        order: BUILD_ORDER,
        move: (id: string, position: { x: number; y: number }) =>
          (nodes.value = changed(nodes.value, id, (each) => ({ ...each, position }))),
      };
    },
    template: `
      <div class="h-[36rem] w-[56rem] max-w-full resize-x overflow-auto border border-default">
        <MagiciansNodeEditor
          v-model:selected="selected"
          v-model:expanded="expanded"
          expand-in-place
          :nodes="nodes"
          :wires="wires"
          :kinds="kinds"
          :order="order"
          :list-below="40"
          root-label="Build"
          direction="down"
          @move="move"
        />
      </div>
    `,
  }),
};

/** A frame of a stage, with no ports of its own. */
const FRAME: NodeKind = {
  id: 'frame',
  label: 'Frame',
  form: 'group',
  inputs: [],
  outputs: [],
  flags: false,
};
/** A frame inside a stage, which wires join to the others of the stage. */
const PART: NodeKind = {
  ...FRAME,
  id: 'part',
  inputs: [port('in', 'Input')],
  outputs: [port('out', 'Output')],
};
const BOX: NodeKind = { ...PART, id: 'box', label: 'Step', form: 'step' };
/** A box of a stage, which flows down its column. */
const box = (
  id: string,
  label: string,
  detail: string,
  more: Partial<EditorNode> = {},
): EditorNode => ({
  id,
  kind: 'box',
  label,
  detail,
  width: 18,
  bypassed: false,
  displayed: false,
  ...more,
});
const frame = (
  id: string,
  label: string,
  nodes: EditorNode[],
  more: Partial<EditorNode> = {},
): EditorNode => ({ ...box(id, label, ''), kind: 'frame', nodes, ...more });
const chain = (...ids: string[]) => ids.slice(1).map((id, at) => wire(ids[at]!, id));

const BAKERY: EditorNode[] = [
  frame('order', 'Order', [box('form', 'Order form', '12 orders for Saturday')], {
    colour: '#3b82f6',
    icon: 'i-lucide-clipboard-list',
  }),
  frame(
    'prepare',
    'Prepare',
    [
      box('weigh', 'Weigh the flour', '4 kinds'),
      box('mix', 'Mix the dough', '3 bowls'),
      box('rest', 'Let the dough rest', 'Two hours'),
    ],
    { colour: '#d97706', icon: 'i-lucide-scale', wires: chain('weigh', 'mix', 'rest') },
  ),
  frame(
    'shape',
    'Shape',
    [
      box('split', 'Split by order', 'Loaves and rolls'),
      box('loaves', 'Shape the loaves', '8 loaves', { column: 1 }),
      box('rolls', 'Shape the rolls', '40 rolls', { column: 1 }),
      box('tray', 'Fill the trays', '6 trays', { column: 2 }),
    ],
    {
      colour: '#0d9488',
      icon: 'i-lucide-shapes',
      wires: [
        { ...wire('split', 'loaves'), label: 'Loaves' },
        { ...wire('split', 'rolls'), label: 'Rolls' },
        wire('loaves', 'tray'),
        wire('rolls', 'tray'),
      ],
    },
  ),
  frame(
    'glaze',
    'Glazes',
    [
      frame('general', 'General', [box('brush', 'What all glazes share', 'One thin coat')]),
      frame('yours', 'Your glazes (4)', [
        box('egg', 'Egg wash', '20 rolls'),
        box('milk', 'Milk', '20 rolls'),
        box('honey', 'Honey', '5 loaves'),
        box('salt', 'Salt water', 'No order uses it', { muted: true }),
      ]),
    ],
    { colour: '#8b5cf6', icon: 'i-lucide-paintbrush' },
  ),
  frame(
    'bake',
    'Bake',
    [
      frame(
        'heat',
        'Heat',
        [
          box('preheat', 'Heat the oven', '230 degrees'),
          box('steam', 'Add steam', 'First minutes'),
        ],
        { kind: 'part' },
      ),
      frame('watch', 'Watch', [box('turn', 'Turn the trays', 'Once')], { kind: 'part' }),
      frame(
        'finish',
        'Finish',
        [box('check', 'Check the crust', 'By colour'), box('cool', 'Cool on racks', 'One hour')],
        { kind: 'part', column: 1, wires: chain('check', 'cool') },
      ),
    ],
    {
      colour: '#ca8a04',
      icon: 'i-lucide-flame',
      wires: [wire('heat', 'finish'), wire('watch', 'finish')],
    },
  ),
  frame('deliver', 'Deliver', [box('van', 'Load the van', '3 stops')], {
    colour: '#ef4444',
    icon: 'i-lucide-truck',
  }),
];

/**
 * A process in stages, each a frame in a row in its own colour. All the frames share one top line
 * and one height, and a fat arrow leads from each to the next. The boxes flow down their columns.
 * Glazes and Bake hold frames of their own. The button beside a frame's name folds it shut and
 * opens it again. Drag or scroll pans. A pinch or Command-scroll, Ctrl-scroll off the Mac, zooms
 * about the pointer, and below half size each box shows only its title. The step menu marks the
 * stage in the middle of the view. A click there, on an arrow or on a stage's name goes to the top
 * of that stage, and Everything shows them all.
 */
export const Stages: StoryObj = {
  render: () => ({
    components: { MagiciansNodeEditor },
    setup: () => ({
      kinds: [FRAME, PART, BOX],
      nodes: BAKERY,
      selected: shallowRef<string>(),
      expanded: shallowRef(
        everyNode(BAKERY)
          .filter((each) => each.nodes)
          .map(({ id }) => id),
      ),
    }),
    template: `
      <div class="h-[44rem] border border-default">
        <MagiciansNodeEditor
          v-model:selected="selected"
          v-model:expanded="expanded"
          stages
          :nodes="nodes"
          :wires="[]"
          :kinds="kinds"
          :list-below="40"
          root-label="Bakery"
          read-only="The story shows the process to explore, not to change."
        />
      </div>
    `,
  }),
};

/**
 * The same process, with a button that turns it from left to right into top to bottom, and back.
 * From top to bottom, the frames share one left edge and one width, and each fat arrow points down.
 * The turn keeps the stage in view.
 */
export const Direction: StoryObj = {
  render: () => ({
    components: { MagiciansNodeEditor, UButton },
    setup: () => ({
      kinds: [FRAME, PART, BOX],
      nodes: BAKERY,
      direction: shallowRef<NetworkDirection>('down'),
      expanded: shallowRef(
        everyNode(BAKERY)
          .filter((each) => each.nodes)
          .map(({ id }) => id),
      ),
    }),
    template: `
      <div class="h-[44rem] border border-default">
        <MagiciansNodeEditor
          v-model:expanded="expanded"
          stages
          :direction="direction"
          opens-on="shape"
          :nodes="nodes"
          :wires="[]"
          :kinds="kinds"
          root-label="Bakery"
          read-only="The story shows the process to explore, not to change."
        >
          <template #controls>
            <UButton
              size="xs"
              color="neutral"
              variant="outline"
              :icon="direction === 'right' ? 'i-lucide-rows-3' : 'i-lucide-columns-3'"
              :aria-label="direction === 'right' ? 'Turn Top to Bottom' : 'Turn Left to Right'"
              :title="direction === 'right' ? 'Puts the stages one under the other' : 'Puts the stages side by side'"
              @click="direction = direction === 'right' ? 'down' : 'right'"
            />
          </template>
        </MagiciansNodeEditor>
      </div>
    `,
  }),
};

/** The marks that the bakery's options carry, each with why. */
const IGNORED = (reason: string): Mark => ({ label: 'ignored', reason, colour: 'error' });
const PART_DONE = (reason: string): Mark => ({ label: 'part', reason, colour: 'info' });
const STOPS = (reason: string): Mark => ({ label: 'stops', reason, colour: 'warning' });

/** A heading of a form, with its rows. */
const heading = (label: string, ...names: string[]) => ({
  type: 'Group',
  label,
  elements: names.map((name) => ({ type: 'Control', scope: `#/properties/${name}` })),
});

const DOUGH: NodeSettings = {
  schema: {
    type: 'object',
    properties: {
      flour: {
        title: 'Flour',
        description: 'Says which flour the dough takes.',
        default: 'wheat',
        oneOf: [
          { const: 'wheat', title: 'Wheat' },
          { const: 'rye', title: 'Rye' },
          { const: 'spelt', title: 'Spelt' },
        ],
      },
      water: {
        title: 'Water',
        type: 'string',
        description: 'Says how much water goes in, as a share of the flour.',
        default: '65%',
      },
      salt: {
        title: 'Salt',
        type: 'boolean',
        description: 'Adds two parts of salt to a hundred of flour.',
        default: true,
      },
      seeds: {
        title: 'Seeds',
        type: 'string',
        description: 'Names the seeds that go in.',
        default: '',
      },
      knead: {
        title: 'Knead by hand',
        type: 'boolean',
        description: 'Leaves the machine out.',
        default: false,
      },
      minutes: {
        title: 'Minutes to knead',
        type: 'integer',
        minimum: 1,
        maximum: 60,
        description: 'Says how long the dough is worked.',
        default: 12,
      },
      steam: {
        title: 'Steam from',
        description: 'Says where the steam comes from.',
        default: 'oven',
        enum: ['oven', 'pan', 'spray'],
      },
      yeast: {
        title: 'Yeast',
        type: 'string',
        readOnly: true,
        default: 'from the starter, never dried',
        description: 'The dough always rises on the starter.',
      },
      label: {
        title: 'Print a label',
        type: 'boolean',
        description: 'Prints the name of each loaf.',
        default: false,
      },
    },
  },
  uischema: {
    type: 'VerticalLayout',
    elements: [
      heading('What goes in', 'flour', 'water', 'salt', 'seeds', 'yeast'),
      heading('Work the dough', 'knead', 'minutes'),
      heading('In the oven', 'steam'),
      heading('Afterward', 'label'),
    ],
  },
  data: { flour: 'rye', knead: true },
  options: {
    flour: [
      { id: 'wheat', label: 'Wheat', choices: ['wheat'] },
      {
        id: 'rye',
        label: 'Rye',
        choices: ['rye'],
        mark: PART_DONE('The scale weighs rye in whole kilos only.'),
      },
      {
        id: 'spelt',
        label: 'Spelt',
        choices: ['spelt'],
        mark: STOPS('The mill grinds no spelt, so the bake stops.'),
      },
    ],
    water: [{ id: 'water', label: 'Water' }],
    seeds: [{ id: 'seeds', label: 'Seeds', mark: IGNORED('The mixer drops no seeds.') }],
    knead: [{ id: 'knead', label: 'Knead by hand' }],
    label: [{ id: 'label', label: 'Print a label', mark: IGNORED('No printer is set up.') }],
  },
  unavailable: { label: 'The bakery prints labels only for loaves that it sells in a shop.' },
  unavailableChoices: {
    steam: [{ choice: 'spray', reason: 'This oven has no sprayer.' }],
  },
};

const SCRIPT: NodeSettings = {
  schema: {
    type: 'object',
    properties: {
      who: { title: 'Who does it', type: 'string', description: 'Names the baker.' },
      stop: {
        title: 'Stop if it fails',
        type: 'boolean',
        description: 'Ends the bake when the step fails.',
        default: true,
      },
    },
  },
  data: { who: 'The early shift' },
};

/** The settings of one swap of the list. */
const swap = (from: string, to: string): NodeSettings => ({
  schema: {
    type: 'object',
    properties: {
      from: { title: 'Take out', type: 'string', description: 'Names what the order asks for.' },
      to: { title: 'Put in', type: 'string', description: 'Names what goes in for it.' },
      whole: {
        title: 'Whole order',
        type: 'boolean',
        description: 'Swaps it in every loaf of the order.',
        default: false,
      },
    },
  },
  data: { from, to },
});

const SWAPS: NodeKind = { ...BOX, id: 'swaps', label: 'List', form: 'list' };
const FORMS: EditorNode[] = [
  frame(
    'dough',
    'Dough',
    [
      box('recipe', 'Recipe', 'For every loaf', {
        width: 38,
        runsBack: 'part',
        settings: { ...DOUGH, columns: 2 },
      }),
      box('swap', 'Swaps', 'In this order', {
        kind: 'swaps',
        width: 22,
        skippable: true,
        runsBack: 'no',
        rows: [
          { id: 'butter', label: 'Butter → oil', bypassed: false, settings: swap('Butter', 'Oil') },
          { id: 'milk', label: 'Milk → water', bypassed: true, settings: swap('Milk', 'Water') },
        ],
      }),
    ],
    { colour: '#d97706', icon: 'i-lucide-scale', wires: chain('recipe', 'swap') },
  ),
  frame(
    'after',
    'After the bake',
    [
      box('cool', 'Cool on racks', 'Your own step', {
        width: 22,
        skippable: true,
        removable: true,
        runsBack: 'both',
        settings: SCRIPT,
      }),
      box('pack', 'Pack the loaves', 'Your own step', {
        width: 22,
        skippable: true,
        removable: true,
        bypassed: true,
        settings: SCRIPT,
      }),
    ],
    { colour: '#0d9488', icon: 'i-lucide-package', wires: chain('cool', 'pack') },
  ),
];

/** Puts another value in the settings that hold one. */
const withValue = (
  settings: NodeSettings | undefined,
  name: string,
  value: unknown,
): NodeSettings | undefined =>
  settings && { ...settings, data: { ...settings.data, [name]: value } };

/**
 * Boxes with their settings as forms. Recipe is a wide box, so its headings stand in two columns.
 * It first lists what differs from its default. A click on a heading opens the rest. A row that
 * changes goes to its new place once the focus leaves the form. Show the marks puts a mark, with
 * why, on each option that the bakery ignores, stops on or does in part, and counts them on each
 * heading, on each box and for the whole network. Steam from, under In the oven, lists spray but
 * says why nobody can pick it. Swaps holds rows in an order, each with an On
 * switch and settings of its own. Skip leaves a step out and keeps its settings, and Remove takes
 * one out.
 */
export const Forms: StoryObj = {
  render: () => ({
    components: { MagiciansNodeEditor, MagiciansNativeCheckbox },
    setup() {
      const nodes = shallowRef(FORMS);
      const change = (id: string, to: (each: EditorNode) => EditorNode) => {
        nodes.value = changed(nodes.value, id, to);
      };
      return {
        nodes,
        kinds: [FRAME, PART, BOX, SWAPS],
        selected: shallowRef<string>(),
        expanded: shallowRef(['dough', 'after']),
        marks: shallowRef(false),
        count: computed(() => countMarks(nodes.value)),
        set: (id: string, name: string, value: unknown) =>
          change(id, (each) => ({ ...each, settings: withValue(each.settings, name, value) })),
        setRow: (id: string, row: string, name: string, value: unknown) =>
          change(id, (each) => ({
            ...each,
            rows: each.rows!.map((one) =>
              one.id === row ? { ...one, settings: withValue(one.settings, name, value) } : one,
            ),
          })),
        bypass: (id: string, bypassed: boolean) => change(id, (each) => ({ ...each, bypassed })),
        bypassRow: (id: string, row: string, bypassed: boolean) =>
          change(id, (each) => ({
            ...each,
            rows: each.rows!.map((one) => (one.id === row ? { ...one, bypassed } : one)),
          })),
        reorder: (id: string, order: string[]) =>
          change(id, (each) => ({
            ...each,
            rows: order.map((row) => each.rows!.find((one) => one.id === row)!),
          })),
        remove(id: string) {
          nodes.value = nodes.value.map((each) => ({
            ...each,
            nodes: each.nodes!.filter((one) => one.id !== id),
            wires: each.wires!.filter(({ from, to }) => from.node !== id && to.node !== id),
          }));
        },
      };
    },
    template: `
      <div class="h-[44rem] border border-default">
        <MagiciansNodeEditor
          v-model:selected="selected"
          v-model:expanded="expanded"
          stages
          :nodes="nodes"
          :wires="[]"
          :kinds="kinds"
          :marked="marks ? 'not full' : undefined"
          root-label="Bakery"
          @setting="set"
          @row-setting="setRow"
          @bypass="bypass"
          @bypass-row="bypassRow"
          @reorder="reorder"
          @remove="remove"
        >
          <template #controls>
            <MagiciansNativeCheckbox
              v-model="marks"
              switch
              size="xs"
              :label="'Show the marks (' + count.marked + ' of ' + count.options + ' options)'"
              title="Marks each option that the bakery ignores, stops on or does in part"
            />
          </template>
        </MagiciansNodeEditor>
      </div>
    `,
  }),
};
