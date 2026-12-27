import type { Meta, StoryObj } from '@storybook-vue/nuxt';
import { computed, shallowRef } from 'vue';
import MagiciansNodeEditor from './MagiciansNodeEditor.vue';
import MagiciansNodeItem from './MagiciansNodeItem.vue';
import type {
  AddButton,
  EditorNode,
  EditorWire,
  FrameOrder,
  LitPath,
  MovePlace,
  NodeKind,
} from './types.ts';

const PORTS = {
  inputs: [{ id: 'in', label: 'Input' }],
  outputs: [{ id: 'out', label: 'Output' }],
  flags: false,
};
const KINDS: NodeKind[] = [
  { id: 'frame', label: 'Frame', form: 'group', inputs: [], outputs: [], flags: false },
  { id: 'box', label: 'Step', form: 'step', ...PORTS },
  { id: 'list', label: 'List', form: 'list', ...PORTS },
];

/** One loaf of the bakery: what shapes it, what glazes it and the shelf that it goes to. */
interface Loaf {
  id: string;
  label: string;
  shape: string;
  glaze: string;
  shelf: string;
}
const LOAVES: Loaf[] = [
  { id: 'rye', label: 'Rye loaf', shape: 'free', glaze: 'water', shelf: 'window' },
  { id: 'milk-loaf', label: 'Milk loaf', shape: 'tin', glaze: 'milk', shelf: 'counter' },
  { id: 'plait', label: 'Plait', shape: 'free', glaze: 'egg', shelf: 'window' },
  { id: 'sandwich', label: 'Sandwich loaf', shape: 'tin', glaze: 'water', shelf: 'counter' },
  { id: 'brioche', label: 'Brioche', shape: 'tin', glaze: 'egg', shelf: 'window' },
];
const SHAPES = [
  ['free', 'By hand'],
  ['tin', 'In a tin'],
] as const;
const GLAZES = [
  ['egg', 'Egg wash'],
  ['milk', 'Milk'],
  ['water', 'Salt water'],
] as const;
const SHELVES = [
  ['window', 'Window shelf'],
  ['counter', 'Counter'],
] as const;

/** A step after the bake: the step that it follows, and whether it runs when that works or fails. */
interface Later {
  id: string;
  up: string | undefined;
  on: 'works' | 'fails';
}

/** What the person changes in the story. */
interface Bakery {
  /** The name of each step of their own. */
  names: Record<string, string>;
  before: string[];
  oven: string[];
  swaps: string[];
  after: Later[];
}
/** The order that the oven works in by itself. */
const OVEN = ['preheat', 'steam', 'bake', 'vent'];
const OVEN_NAMES: Record<string, string> = {
  preheat: 'Heat the oven',
  steam: 'Add steam',
  bake: 'Bake',
  vent: 'Let the steam out',
};
const SWAP_NAMES: Record<string, string> = {
  butter: 'Butter → oil',
  honey: 'Honey → syrup',
  wheat: 'Wheat → spelt',
};
const START: Bakery = {
  names: {
    wash: 'Wash the bowls',
    fetch: 'Fetch the flour',
    cool: 'Cool on racks',
    pack: 'Pack the loaves',
    call: 'Call the baker',
  },
  before: ['wash', 'fetch'],
  oven: ['preheat', 'bake', 'steam', 'vent'],
  swaps: ['butter', 'honey', 'wheat'],
  after: [
    { id: 'cool', up: undefined, on: 'works' },
    { id: 'pack', up: 'cool', on: 'works' },
    { id: 'call', up: 'cool', on: 'fails' },
  ],
};

const wire = (from: string, to: string, label?: string): EditorWire => ({
  id: `${from}-${to}`,
  from: { node: from, port: 'out' },
  to: { node: to, port: 'in' },
  ...(label === undefined ? {} : { label }),
});
const chain = (ids: string[]) => ids.slice(1).map((id, at) => wire(ids[at]!, id));

/** The steps after the bake in the order that the frame draws them, each with its depth. */
function branches(after: Later[], up?: string, column = 0): (Later & { column: number })[] {
  return after
    .filter((each) => each.up === up)
    .toSorted((one, other) => Number(one.on === 'fails') - Number(other.on === 'fails'))
    .flatMap((each) => [{ ...each, column }, ...branches(after, each.id, column + 1)]);
}

/** The order and the wires of each frame whose steps move. */
const ORDERS = {
  before: ({ before }: Bakery): FrameOrder => ({
    frame: 'before',
    nodes: before.map((id) => ({ id })),
    wires: chain(before),
  }),
  oven: ({ oven }: Bakery): FrameOrder => ({
    frame: 'oven',
    nodes: oven.map((id) => ({ id })),
    wires: chain(oven),
  }),
  after: ({ after }: Bakery): FrameOrder => ({
    frame: 'after',
    nodes: branches(after).map(({ id, column }) => ({ id, column })),
    wires: after.flatMap(({ id, up, on }) =>
      up === undefined ? [] : [wire(up, id, on === 'works' ? 'If it works' : 'If it fails')],
    ),
  }),
};

const ADD_STEP: AddButton = {
  id: 'next',
  label: 'Add a step',
  says: 'Adds a step of your own here',
};
const ADD_BRANCHES: AddButton[] = [
  { id: 'works', label: 'If it works', says: 'Adds a step that runs when this one works' },
  { id: 'fails', label: 'If it fails', says: 'Adds a step that runs when this one fails' },
];

const box = (id: string, label: string, more: Partial<EditorNode> = {}): EditorNode => ({
  id,
  kind: 'box',
  label,
  width: 16,
  bypassed: false,
  displayed: false,
  ...more,
});
const frame = (id: string, label: string, nodes: EditorNode[], more: Partial<EditorNode> = {}) =>
  box(id, label, { kind: 'frame', nodes, ...more });

/** The step that runs only when the first step of a chain fails, so it would always run without it. */
const wouldAlwaysRun = ({ after }: Bakery, id: string) =>
  after.some((each) => each.id === id && each.up === undefined)
    ? after.find(({ up, on }) => up === id && on === 'fails')
    : undefined;

/**
 * The steps after the bake without one. What came after it follows the step before it: on a failure
 * where it waited for one, and else as the step that goes did.
 */
function afterWithout({ after }: Bakery, id: string): Later[] {
  const gone = after.find((each) => each.id === id);
  return after
    .filter((each) => each.id !== id)
    .map((each) =>
      each.up === id
        ? { ...each, up: gone!.up, on: each.on === 'fails' ? each.on : gone!.on }
        : each,
    );
}

/** A step of the person's own, which moves, and goes on their word. */
function ownStep(bakery: Bakery, id: string, adds: AddButton[], column = 0): EditorNode {
  const { names } = bakery;
  const waits = wouldAlwaysRun(bakery, id);
  return box(id, names[id]!, {
    detail: 'Your own step',
    moves: true,
    removable: true,
    ...(waits === undefined
      ? {}
      : {
          removeUnavailable: `${names[waits.id]} runs only when this step fails. Remove it first`,
        }),
    adds,
    column,
  });
}

/** The oven's own steps, with the mark while they are in another order. */
const ovenOf = (bakery: Bakery) =>
  frame(
    'oven',
    'In the oven',
    bakery.oven.map((id) => box(id, OVEN_NAMES[id]!, { moves: true })),
    {
      wires: ORDERS.oven(bakery).wires,
      ...(bakery.oven.join() === OVEN.join()
        ? {}
        : {
            outOfOrder: {
              why: 'The oven does this in another order',
              label: "Oven's order",
              says: 'Puts these steps back in the order that the oven does them',
            },
          }),
    },
  );
const swapsOf = ({ swaps }: Bakery) =>
  box('swap', 'Swaps', {
    kind: 'list',
    detail: 'In this order',
    column: 1,
    rows: swaps.map((id) => ({ id, label: SWAP_NAMES[id]!, bypassed: false })),
  });

/** The stages that nothing changes. */
const STILL = {
  loaves: frame(
    'loaves',
    'Loaves',
    [box('every', 'Every loaf', { detail: `${LOAVES.length} loaves` })],
    { colour: '#d97706', icon: 'i-lucide-croissant' },
  ),
  shapes: frame(
    'shapes',
    'Shapes',
    SHAPES.map(([id, label]) => box(id, label)),
    { colour: '#0d9488', icon: 'i-lucide-shapes' },
  ),
  glazes: frame(
    'glazes',
    'Glazes',
    GLAZES.map(([id, label]) => box(id, label)),
    { colour: '#8b5cf6', icon: 'i-lucide-paintbrush' },
  ),
  shelves: frame('shelves', 'Shelves', [box('shelf', 'Where they go')], {
    colour: '#64748b',
    icon: 'i-lucide-store',
  }),
};

/** The whole network, as the story's data has it now. */
const stagesOf = (bakery: Bakery): EditorNode[] => [
  frame(
    'before',
    'Before',
    bakery.before.map((id) => ownStep(bakery, id, [ADD_STEP])),
    {
      colour: '#3b82f6',
      icon: 'i-lucide-play',
      wires: ORDERS.before(bakery).wires,
      ...(bakery.before.length === 0 ? { adds: [ADD_STEP] } : {}),
    },
  ),
  STILL.loaves,
  STILL.shapes,
  STILL.glazes,
  frame('baking', 'Bake', [ovenOf(bakery), swapsOf(bakery)], {
    colour: '#ca8a04',
    icon: 'i-lucide-flame',
  }),
  frame(
    'after',
    'After',
    branches(bakery.after).map(({ id, column }) => ownStep(bakery, id, ADD_BRANCHES, column)),
    {
      colour: '#ef4444',
      icon: 'i-lucide-flag',
      wires: ORDERS.after(bakery).wires,
      adds: [{ id: 'chain', label: 'Add a step', says: 'Starts a new chain of steps' }],
    },
  ),
  STILL.shelves,
];

/** The wires from the shapes to the glazes, one for each pair that a loaf has. */
const JOINS = [
  ...new Map(LOAVES.map(({ shape, glaze }) => [`${shape} ${glaze}`, wire(shape, glaze)])).values(),
];

/** The steps wired to one in its frame, before it and after it. */
function wiredTo(start: string, wires: EditorWire[]): string[] {
  const reach = (from: string, forward: boolean): string[] =>
    wires
      .filter((each) => (forward ? each.from : each.to).node === from)
      .flatMap((each) => {
        const next = (forward ? each.to : each.from).node;
        return [next, ...reach(next, forward)];
      });
  return [start, ...reach(start, true), ...reach(start, false)];
}

/** What joins a loaf, a shape, a glaze or a shelf: every loaf that takes it, and all that they take. */
function pathOf(loaves: Loaf[], oven: string[]): LitPath {
  return {
    nodes: [...loaves.flatMap(({ shape, glaze }) => [shape, glaze]), 'oven', ...oven, 'swap'],
    items: { every: loaves.map(({ id }) => id), shelf: loaves.map(({ shelf }) => shelf) },
    wires: [
      ...loaves.map(({ shape, glaze }) => `${shape}-${glaze}`),
      ...chain(oven).map(({ id }) => id),
    ],
  };
}

/** Every step under one, itself included. */
const under = (after: Later[], id: string): string[] => [
  id,
  ...after.filter(({ up }) => up === id).flatMap((each) => under(after, each.id)),
];

/** Every place where a step of the person's own can go, as the story would hold it there. */
function ownPlaces(bakery: Bakery, id: string): { id: string; says: string; to: Bakery }[] {
  const before = bakery.before.filter((each) => each !== id);
  const gone = bakery.after.find((each) => each.id === id);
  // What came after a step that leaves the tree follows the step before it.
  const left = afterWithout(bakery, id);
  // A step with one after it that waits for its failure has to stay before it.
  const chained = (wouldAlwaysRun(bakery, id) === undefined ? [...before, id] : []).map(
    (_, at) => ({
      id: `before ${at}`,
      says: `step ${at + 1} of ${before.length + 1} in Before`,
      to: { ...bakery, before: before.toSpliced(at, 0, id), after: left },
    }),
  );
  const own = gone === undefined ? [id] : under(bakery.after, id);
  const carried =
    gone === undefined
      ? []
      : bakery.after.filter((each) => own.includes(each.id) && each.id !== id);
  const others = bakery.after.filter((each) => !own.includes(each.id));
  const branched = [undefined, ...branches(others).map((each) => each.id)].flatMap((up) =>
    (up === undefined ? (['works'] as const) : (['works', 'fails'] as const)).map((on) => ({
      id: `after ${up} ${on}`,
      says:
        up === undefined
          ? 'the start of a chain in After'
          : `after ${bakery.names[up]}, if it ${on}`,
      to: { ...bakery, before, after: [...others, { id, up, on }, ...carried] },
    })),
  );
  return [...chained, ...branched];
}

/** The places of a step, each as the editor takes it. */
function placesOf(bakery: Bakery, id: string): (MovePlace & { to: Bakery })[] {
  const inOven = bakery.oven.includes(id);
  const oven = bakery.oven.filter((each) => each !== id);
  const places = inOven
    ? bakery.oven.map((_, at) => ({
        id: `oven ${at}`,
        says: `step ${at + 1} of ${bakery.oven.length} in In the oven`,
        to: { ...bakery, oven: oven.toSpliced(at, 0, id) },
      }))
    : ownPlaces(bakery, id);
  const framesOf = (to: Bakery) =>
    inOven ? [ORDERS.oven(to)] : [ORDERS.before(to), ORDERS.after(to)];
  const now = JSON.stringify(framesOf(bakery));
  let found = false;
  return places.map((place) => {
    const frames = framesOf(place.to);
    const here = !found && JSON.stringify(frames) === now;
    found ||= here;
    return { ...place, frames, now: here };
  });
}

const TEMPLATE = `
  <div class="h-[44rem] border border-default">
    <MagiciansNodeEditor
      v-model:selected="selected"
      v-model:item="item"
      v-model:expanded="expanded"
      stages
      :nodes="nodes"
      :wires="wires"
      :kinds="kinds"
      :lit="lit"
      :says="says"
      :places-of="placesOf"
      root-label="Bakery"
      @place="place"
      @reorder="reorder"
      @put-in-order="putInOrder"
      @add="add"
      @remove="remove"
    >
      <template #contents="{ node }">
        <div v-if="node.id === 'every'" class="p-1 text-xs">
          <MagiciansNodeItem
            v-for="loaf in loaves"
            :key="loaf.id"
            :item="loaf.id"
            :title="'Lights the path of ' + loaf.label"
          >{{ loaf.label }}</MagiciansNodeItem>
        </div>
        <div v-if="node.id === 'shelf'" class="p-1 text-xs">
          <MagiciansNodeItem
            v-for="[id, label] in shelves"
            :key="id"
            :item="id"
            :title="'Lights the path of ' + label"
          >{{ label }}</MagiciansNodeItem>
        </div>
      </template>
    </MagiciansNodeEditor>
  </div>
`;

/** The story's data with one more step, where an add button of `at` stands. */
function withStep(bakery: Bakery, id: string, at: string, button: string): Bakery {
  const { names, before, after } = bakery;
  const more = { ...bakery, names: { ...names, [id]: 'New step' } };
  if (button === 'next') {
    return { ...more, before: before.toSpliced(before.indexOf(at) + 1, 0, id) };
  }
  const on = button === 'fails' ? 'fails' : 'works';
  return { ...more, after: [...after, { id, up: button === 'chain' ? undefined : at, on }] };
}

/** The story's data without a step. What came after it follows the step before it. */
function withoutStep(bakery: Bakery, id: string): Bakery {
  return {
    ...bakery,
    before: bakery.before.filter((each) => each !== id),
    after: afterWithout(bakery, id),
  };
}

/** The loaves that a pressed thing joins: a loaf itself, or its shape, its glaze or its shelf. */
const loavesOn = (pressed: string | undefined) =>
  LOAVES.filter(({ id, shape, glaze, shelf }) =>
    [id, shape, glaze, shelf].some((each) => each === pressed),
  );

/** What the story lights for a press on a box, or on an item in it. */
function litFor(bakery: Bakery, pressed: string, item: string | undefined): LitPath {
  const loaves = loavesOn(item ?? pressed);
  if (loaves.length > 0) {
    return pathOf(loaves, bakery.oven);
  }
  if (item !== undefined) {
    return { nodes: [], items: { [pressed]: [item] } };
  }
  const wires = Object.values(ORDERS).flatMap((order) => order(bakery).wires);
  const nodes = wiredTo(pressed, wires);
  const on = wires.filter(({ from, to }) => nodes.includes(from.node) && nodes.includes(to.node));
  return { nodes, wires: on.map(({ id }) => id) };
}

const meta: Meta<typeof MagiciansNodeItem> = {
  title: 'Node editor/MagiciansNodeItem',
  component: MagiciansNodeItem,
};
export default meta;

/**
 * The lit path, and the grips. Every loaf and the shelves hold items that the story draws. A press
 * on one lights the shapes, the glazes and the shelf that it joins, and fades the rest. A wire from
 * one stage to another shows only then. A press on a box's title also zooms to the box. A second
 * press, the empty canvas or Escape puts the light out, and the line at the foot says what the last
 * press did. A grip moves a step or a row, by a drag, or with Space, the arrow keys and Space. Your
 * own steps go from Before to After and back, and to any place in the tree of After. The oven does
 * its steps in another order, so a mark says so, and Oven's order puts them back.
 */
export const LitPathAndGrips: StoryObj = {
  render: () => ({
    components: { MagiciansNodeEditor, MagiciansNodeItem },
    setup() {
      const bakery = shallowRef(START);
      const selected = shallowRef<string>();
      const item = shallowRef<string>();
      const did = shallowRef('A press on anything lights its path. A grip moves a step.');
      const lit = computed(() =>
        selected.value === undefined ? undefined : litFor(bakery.value, selected.value, item.value),
      );
      let added = 0;
      return {
        kinds: KINDS,
        nodes: computed(() => stagesOf(bakery.value)),
        wires: JOINS,
        selected,
        item,
        lit,
        says: computed(() => {
          const loaves = loavesOn(item.value ?? selected.value);
          return loaves.length > 0
            ? `${loaves.length} of ${LOAVES.length} loaves are on this path`
            : lit.value === undefined
              ? did.value
              : `${lit.value.nodes.length || 1} on this path`;
        }),
        loaves: LOAVES,
        shelves: SHELVES,
        expanded: shallowRef([...Object.keys(STILL), 'before', 'baking', 'oven', 'after']),
        placesOf: (id: string) => placesOf(bakery.value, id),
        place(id: string, to: string) {
          bakery.value = placesOf(bakery.value, id).find((each) => each.id === to)!.to;
        },
        reorder(_: string, swaps: string[]) {
          bakery.value = { ...bakery.value, swaps };
        },
        putInOrder() {
          bakery.value = { ...bakery.value, oven: OVEN };
          did.value = 'In the oven is back in the order that the oven does it.';
        },
        add(at: string, button: string) {
          added += 1;
          bakery.value = withStep(bakery.value, `own-${added}`, at, button);
          did.value = 'Added New step.';
        },
        remove(id: string) {
          bakery.value = withoutStep(bakery.value, id);
          did.value = `Removed ${bakery.value.names[id]}.`;
        },
      };
    },
    template: TEMPLATE,
  }),
};
