/**
 * A group that expands in place: its card grows in the network to show the nodes it holds, and
 * the nodes beside it and under it move aside. The nodes it holds keep their places from the
 * group's own corner, and follow it in the Tab order.
 */
import { useVueFlow } from '@vue-flow/core';
import type { Dimensions, Edge, GraphNode, Node, Position, Rect, XYPosition } from '@vue-flow/core';
import { computed, shallowRef, watch } from 'vue';
import type { Ref, ShallowRef } from 'vue';
import { remIn } from '../theme/rem.ts';
import { useOnPage } from '../windowing/on-page.ts';
import type { SizeOfNode } from './editor-context.ts';
import { inOrder, positionOf, toFlow } from './network.ts';
import type { DrawnNode, Network } from './network.ts';
import type { PlacedMove } from './move-place.ts';
import { useStagedLayouts } from './staged-layouts.ts';
import { useTakenLayout } from './taken-layout.ts';
import type { EditorNode, EditorWire, NetworkDirection, NodeKind, WireEnd } from './types.ts';

/** The room around the nodes that a group expanded in place shows, inside its card, in rem. */
export const GROUP_PAD = 1;

/** How a frame, a fat arrow or a box draws in a network of stages, with each length in pixels. */
export interface StagedLook {
  size: Dimensions;
  /** The height of a frame's heading. */
  head: number;
  /** The font size of every title, where the boxes show only those. */
  title?: number;
  /** The colour of the stage. */
  colour: string | undefined;
  /** Whether the node is a stage's own frame, rather than one inside it. */
  stage?: boolean;
  /** The stage that a fat arrow goes on to. */
  next?: EditorNode;
  /** The sides that the ports of a box, or of a frame inside a stage, stand on. */
  sides?: { input: Position; output: Position };
  /** Where the buttons that add a node to a frame stand, from the frame's corner. */
  adds?: XYPosition;
}

/**
 * What each node the editor draws carries, besides the node itself and its kind.
 *
 * @public
 */
export interface PlacedNode extends DrawnNode {
  /**
   * Where the group is expanded in place: the width of its grown card, and the height of the room
   * under its head where the nodes it holds sit.
   */
  grown?: Dimensions;
  /** How far the editor drew the node from its own position, which a drag takes back off. */
  offset: XYPosition;
  /** How the node draws in a network of stages. */
  staged?: StagedLook;
}

/**
 * A node the editor draws, with the id of the group expanded in place that holds it, if one does.
 *
 * @public
 */
export interface HeldNode {
  node: EditorNode;
  holder: string | undefined;
}

/** A network laid out, with each group expanded in place grown to hold its own. */
export interface LaidOutNetwork {
  nodes: Node<PlacedNode>[];
  edges: Edge[];
  /** Each node drawn, by id, with the group that holds it. */
  holders: Map<string, HeldNode>;
  /** Every wire drawn, those inside the groups expanded in place included. */
  wires: EditorWire[];
  /** The box that its nodes take up, which always holds its own corner. */
  box: Rect;
}

/** What a layout reads besides the network. */
export interface Expansion {
  kinds: NodeKind[];
  /** The ids of the nodes in the Tab order, which the nodes inside each group follow too. */
  order: string[];
  /** The ids of the groups expanded in place. */
  open: readonly string[];
  /** The size of each node as the editor measured it, before it grew. */
  heads: Readonly<Record<string, Dimensions>>;
  /** The room around the nodes that a grown group shows, in Vue Flow's pixels. */
  pad: number;
}

/** A grown group: the nodes it holds laid out, and the sizes of its head, its card and its room. */
interface Growth {
  laid: LaidOutNetwork;
  head: Dimensions;
  card: Dimensions;
  room: Dimensions;
}

const plus = (a: XYPosition, b: XYPosition) => ({ x: a.x + b.x, y: a.y + b.y });

/** The box that the nodes of one network take up, with the network's own corner at 0, 0 in it. */
function boxOf(placed: Rect[]): Rect {
  const x = Math.min(0, ...placed.map((each) => each.x));
  const y = Math.min(0, ...placed.map((each) => each.y));
  return {
    x,
    y,
    width: Math.max(0, ...placed.map((each) => each.x + each.width)) - x,
    height: Math.max(0, ...placed.map((each) => each.y + each.height)) - y,
  };
}

/**
 * How far a node moves aside for the groups of its network that grew: right by as much as each
 * group grew wider, where the node sits past the right edge of the group's head, and down by as
 * much as each group grew taller, where it sits past the head's bottom edge. So a node under a
 * group stays in its column, and a node beside it stays at its height.
 */
function shiftOf(node: EditorNode, nodes: EditorNode[], grown: Map<string, Growth>): XYPosition {
  const by = { x: 0, y: 0 };
  for (const other of nodes) {
    const group = grown.get(other.id);
    if (group !== undefined && other !== node) {
      const { head } = group;
      const [at, from] = [positionOf(node), positionOf(other)];
      by.x += at.x >= from.x + head.width ? group.card.width - head.width : 0;
      by.y += at.y >= from.y + head.height ? group.room.height : 0;
    }
  }
  return by;
}

/**
 * Lays out one network, its nodes in the order given. The nodes and wires of each group in `open`
 * join the network's holders and wires at once. Its geometry waits for its head: a group whose
 * head the editor has measured grows. Its card widens to hold the nodes it holds, and a room under
 * its head shows them, each where its own position puts it from the room's corner. A node past the
 * room's left or top edge grows the room that way. Each node past the right edge of the group's
 * head moves right by as much as the group grows wider, and each node past its bottom edge moves
 * down by as much as it grows taller, so the network keeps its order on each axis. The nodes a
 * group holds follow it, so Tab reaches them after it.
 */
export function layOut(
  network: Network,
  given: Expansion,
  holder?: string,
  depth = 0,
): LaidOutNetwork {
  const { kinds, order, open, heads, pad } = given;
  const inside = new Map<string, LaidOutNetwork>();
  const grown = new Map<string, Growth>();
  for (const node of network.nodes) {
    if (open.includes(node.id) && node.nodes !== undefined) {
      const inner = { nodes: inOrder(node.nodes, order), wires: node.wires ?? [] };
      const laid = layOut(inner, given, node.id, depth + 1);
      inside.set(node.id, laid);
      const head = heads[node.id];
      if (head !== undefined) {
        const room = { width: laid.box.width + 2 * pad, height: laid.box.height + 2 * pad };
        const card = { width: Math.max(head.width, room.width), height: head.height + room.height };
        grown.set(node.id, { laid, head, card, room });
      }
    }
  }

  const flow = toFlow(network, kinds);
  const nodes: Node<PlacedNode>[] = [];
  // Vue Flow draws a group's nodes one level above the group. Its wires go on that level too, or
  // the group's card would hide them.
  const edges = depth === 0 ? flow.edges : flow.edges.map((edge) => ({ ...edge, zIndex: depth }));
  const holders = new Map(network.nodes.map((node) => [node.id, { node, holder }]));
  const wires = [...network.wires];
  const placed: Rect[] = [];
  for (const drawn of flow.nodes) {
    const node = drawn.data!.node;
    const offset = shiftOf(node, network.nodes, grown);
    const at = plus(drawn.position, offset);
    const group = grown.get(node.id);
    placed.push({ ...at, ...(group?.card ?? heads[node.id] ?? { width: 0, height: 0 }) });
    nodes.push({
      ...drawn,
      position: at,
      data: {
        ...drawn.data!,
        offset,
        grown: group && { width: group.card.width, height: group.room.height },
      },
    });
    const held = inside.get(node.id);
    if (held !== undefined) {
      wires.push(...held.wires);
      for (const [id, each] of held.holders) {
        holders.set(id, each);
      }
    }
    if (group !== undefined) {
      const { laid, head } = group;
      const into = { x: pad - laid.box.x, y: head.height + pad - laid.box.y };
      for (const inner of laid.nodes) {
        const own = inner.parentNode === undefined;
        nodes.push(
          own
            ? {
                ...inner,
                parentNode: node.id,
                position: plus(inner.position, into),
                data: { ...inner.data!, offset: plus(inner.data!.offset, into) },
              }
            : inner,
        );
      }
      edges.push(...laid.edges);
    }
  }
  return { nodes, edges, holders, wires, box: boxOf(placed) };
}

/** What the person chose and started in the editor, which the editor lets go of as it stops drawing it. */
export interface Choices {
  selected: Ref<string | undefined>;
  /** The row or the item of the chosen node that the person pressed. */
  item: Ref<string | undefined>;
  also: Ref<string[]>;
  wireFrom: ShallowRef<WireEnd | undefined>;
}

/** Lets go of the chosen nodes among `hidden`, and ends a wire started at one of them. */
function letGoOf({ selected, item, also, wireFrom }: Choices, hidden: string[]) {
  if (selected.value !== undefined && hidden.includes(selected.value)) {
    selected.value = undefined;
    item.value = undefined;
  }
  if (also.value.some((id) => hidden.includes(id))) {
    also.value = also.value.filter((id) => !hidden.includes(id));
  }
  if (wireFrom.value !== undefined && hidden.includes(wireFrom.value.node)) {
    wireFrom.value = undefined;
  }
}

/** The size of each node as it draws before it grows, as the nodes measure themselves. */
function useHeads(pane: Readonly<Ref<HTMLElement | null>>) {
  /** The size of each node as it draws before it grows, as the nodes measure themselves. */
  const heads = shallowRef<Record<string, Dimensions>>({});
  /** A rem in Vue Flow's pixels, as the page drew it when a node last measured itself. */
  const rem = shallowRef(0);

  /** What each node measured by its head reads of its size. */
  const read = new Map<Element, SizeOfNode>();
  let observer: ResizeObserver | undefined;

  /**
   * Takes the sizes that changed, all in one write, so the network lays itself out once however
   * many nodes measure themselves. A grown group gives only its head's height, and keeps the width
   * it had. A hidden node measures 0 high, its head too.
   */
  function resized(entries: ResizeObserverEntry[]) {
    const next = { ...heads.value };
    let changed = false;
    for (const { target } of entries) {
      const { node, size: given } = read.get(target)!();
      const known = next[node];
      const size = 'width' in given ? given : { width: known!.width, height: given.height };
      if (size.height > 0 && (known?.width !== size.width || known.height !== size.height)) {
        next[node] = size;
        changed = true;
      }
    }
    if (changed) {
      rem.value = remIn(pane.value!.ownerDocument);
      heads.value = next;
    }
  }

  /** Measures a node each time its head changes size, until the function it gives back runs. */
  function measure(head: Element, sizeOf: SizeOfNode) {
    read.set(head, sizeOf);
    observer?.observe(head);
    return () => {
      read.delete(head);
      observer!.unobserve(head);
    };
  }

  /** Forgets the size of a node that the editor no longer draws. */
  function forget(node: string) {
    const { [node]: gone, ...kept } = heads.value;
    if (gone !== undefined) {
      heads.value = kept;
    }
  }

  useOnPage(pane, (page) => {
    rem.value = remIn(page);
    const its = new page.defaultView!.ResizeObserver(resized);
    for (const head of read.keys()) {
      its.observe(head);
    }
    observer = its;
    return () => its.disconnect();
  });

  return { heads, rem, measure, forget };
}

/**
 * The network as the editor draws it, its nodes in the Tab order. Where `expandInPlace` is on,
 * each group in `expanded` grows, once its node has measured itself. Where `stages` is on, each
 * group is a frame, open while `expanded` holds it, and `far` says whether the boxes show only
 * their titles.
 */
export function useExpandInPlace(
  props: {
    kinds: NodeKind[];
    order: string[];
    expandInPlace: boolean;
    stages: boolean;
    direction: NetworkDirection;
  },
  network: Readonly<Ref<Network>>,
  expanded: Ref<string[]>,
  choices: Choices,
  far: Readonly<Ref<boolean>>,
  placed: Readonly<Ref<PlacedMove | undefined>>,
  pane: Readonly<Ref<HTMLElement | null>>,
) {
  const { dimensions } = useVueFlow();
  const { heads, rem, measure, forget } = useHeads(pane);
  const staged = useStagedLayouts(props, network, expanded, heads, rem, placed, dimensions);
  const flow = computed(() => {
    if (props.stages) {
      return (far.value ? staged.far : staged.near).value;
    }
    return layOut(network.value, {
      kinds: props.kinds,
      order: props.order,
      open: props.expandInPlace ? expanded.value : [],
      heads: heads.value,
      pad: GROUP_PAD * rem.value,
    });
  });

  useTakenLayout(flow);

  // A selection never holds a node the editor doesn't draw. However a node leaves, as a group
  // collapses or opens, or as the app takes it out, the editor lets go of it.
  watch(
    () => flow.value.holders,
    (now, before) =>
      letGoOf(
        choices,
        [...before.keys()].filter((id) => !now.has(id)),
      ),
  );

  /** Expands a group in place, or collapses it back to one node. */
  function toggle(group: string) {
    expanded.value = expanded.value.includes(group)
      ? expanded.value.filter((id) => id !== group)
      : [...expanded.value, group];
  }

  /** Where a node that the person dragged now sits, less how far the editor drew it from there. */
  function ownPlace({ id, position }: GraphNode): XYPosition {
    const { offset } = flow.value.nodes.find((drawn) => drawn.id === id)!.data!;
    return { x: position.x - offset.x, y: position.y - offset.y };
  }

  /** Whether two nodes sit in different networks: one in a group expanded in place, one not. */
  const apart = (one: string, other: string) =>
    flow.value.holders.get(one)?.holder !== flow.value.holders.get(other)?.holder;

  return {
    flow,
    /** A rem in Vue Flow's pixels. */
    rem,
    /** The stages at a size to read, and zoomed out to their titles. */
    staged,
    /** The size of each node as it draws before it grows. */
    heads,
    /** Expands a group in place, or collapses it back to one node. */
    toggle,
    /** Measures a node each time its head changes size, until the function it gives back runs. */
    measure,
    /** Forgets the size of a node that the editor no longer draws. */
    forget,
    /** Where a node that the person dragged now sits, less how far the editor drew it from there. */
    ownPlace,
    apart,
  };
}
