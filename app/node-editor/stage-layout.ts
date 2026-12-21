/**
 * The layout of a network of stages. Each stage is a frame in a row, and all the frames share one
 * top line and one height. The boxes of a frame flow down its columns from the top, with the same
 * gap between each, and a frame can hold frames. A fat arrow stands between each stage and the next.
 */
import { MarkerType, Position } from '@vue-flow/core';
import type { Dimensions, Edge, Node, Rect, XYPosition } from '@vue-flow/core';
import type { HeldNode, LaidOutNetwork, PlacedNode } from './expand.ts';
import { EDITOR_NODE_TYPE, MUTED_NODE, inOrder, kindOf, toEdges } from './network.ts';
import type { Network } from './network.ts';
import type { EditorNode, EditorWire, NodeKind } from './types.ts';

/** The Vue Flow node types that a frame and a fat arrow draw as. */
const FRAME_NODE_TYPE = 'frame';
const ARROW_NODE_TYPE = 'arrow';
/** The Vue Flow edge type that a wire over stages draws as. */
const WIRE_EDGE_TYPE = 'wire';

/** The zoom below which each box shows only its title. */
export const FAR_ZOOM = 0.5;

/** The room that each part of the layout takes, in rem. */
export const STAGE_ROOM = {
  /** Between a frame's edge and its boxes. */
  pad: 2,
  /** Between two columns of a frame. */
  columns: 4,
  /** Between two stages, where the fat arrow stands. */
  stages: 8,
  /** The width of a box that gives none, and of a frame that shows no box. */
  box: 12,
  /** At a size to read: a frame's heading, and the gap between two boxes of a column. */
  near: { head: 3.5, gap: 2.5 },
  /** Under a box or a frame's last box, where the buttons that add a node stand. */
  adds: 1.75,
  /** Zoomed out, where the headings draw larger, and each box is `box` high. */
  far: { head: 9, gap: 4, box: 15 },
};

/** What a stage layout reads besides the network. */
export interface StageLayout {
  kinds: NodeKind[];
  /** The ids of the nodes in the Tab order, which the boxes of each column follow too. */
  order: string[];
  /** The ids of the frames that are open. */
  open: readonly string[];
  /** The size of each box as the editor measured it. */
  heads: Readonly<Record<string, Dimensions>>;
  /** A rem in Vue Flow's pixels. */
  rem: number;
  /** Whether the boxes show only their titles, each at one height. */
  far: boolean;
}

/** What a wire over stages carries. */
export interface DrawnWire {
  /** Whether the wire goes from one stage to another, so it draws only on the lit path. */
  crosses: boolean;
}

/** One frame laid out: what it holds, placed from its own corner, and its size. */
interface FlowedFrame {
  nodes: Node<PlacedNode>[];
  edges: Edge[];
  holders: Map<string, HeldNode>;
  wires: EditorWire[];
  size: Dimensions;
  /** Where the frame's own buttons that add a node stand. */
  adds: XYPosition;
}

/** The nodes of a frame in its columns, from left to right. */
function columnsOf(nodes: EditorNode[]): EditorNode[][] {
  const columns = new Map<number, EditorNode[]>();
  for (const node of nodes) {
    const at = node.column ?? 0;
    columns.set(at, [...(columns.get(at) ?? []), node]);
  }
  return [...columns].toSorted(([one], [other]) => one - other).map(([, column]) => column);
}

/**
 * The sides that a frame's wires use: the bottom of a box and the top of the next where they stand
 * in one column, and the right and the left where they don't.
 */
function sidesIn(wires: EditorWire[], nodes: EditorNode[]) {
  const column = new Map(nodes.map((node) => [node.id, node.column ?? 0]));
  const down = wires.filter(({ from, to }) => column.get(from.node) === column.get(to.node));
  const above = new Set(down.map(({ from }) => from.node));
  const below = new Set(down.map(({ to }) => to.node));
  return (id: string) => ({
    input: below.has(id) ? Position.Top : Position.Left,
    output: above.has(id) ? Position.Bottom : Position.Right,
  });
}

/** Where the boxes of a frame sit from its corner, and how large they make it. */
function placesIn(
  frame: EditorNode,
  nodes: EditorNode[],
  inner: Map<string, FlowedFrame>,
  given: StageLayout,
) {
  const { heads, rem, far } = given;
  const { head, gap } = far ? STAGE_ROOM.far : STAGE_ROOM.near;
  const pad = STAGE_ROOM.pad * rem;
  const sizeOf = (node: EditorNode): Dimensions =>
    inner.get(node.id)?.size ?? {
      width: (node.width ?? STAGE_ROOM.box) * rem,
      height: far ? STAGE_ROOM.far.box * rem : (heads[node.id]?.height ?? 0),
    };
  /** The room that the buttons of a node take, which no box shows zoomed out. */
  const roomOf = ({ adds = [] }: EditorNode) =>
    far || adds.length === 0 ? 0 : STAGE_ROOM.adds * rem;
  const places = new Map<string, Rect>();
  let x = pad;
  let right = STAGE_ROOM.box * rem;
  let bottom = head * rem;
  let first: number | undefined;
  for (const column of columnsOf(nodes)) {
    const width = Math.max(...column.map((node) => sizeOf(node).width));
    let y = head * rem;
    for (const node of column) {
      const size = sizeOf(node);
      // The frames of one column are all as wide as it.
      places.set(node.id, { x, y, ...size, width: inner.has(node.id) ? width : size.width });
      const under = size.height + (inner.has(node.id) ? 0 : roomOf(node));
      bottom = Math.max(bottom, y + under + pad);
      y += under + gap * rem;
    }
    first ??= y;
    right = Math.max(right, x + width + pad);
    x += width + STAGE_ROOM.columns * rem;
  }
  const adds = { x: pad, y: first ?? bottom };
  const room = given.open.includes(frame.id) ? roomOf(frame) : 0;
  if (room > 0) {
    bottom = Math.max(bottom, adds.y + room + pad);
  }
  return { places, adds, size: { width: right, height: bottom } };
}

/** Adds what a frame holds to what holds the frame. */
function takeIn(into: Omit<FlowedFrame, 'size' | 'adds'>, held: FlowedFrame) {
  into.nodes.push(...held.nodes);
  into.edges.push(...held.edges);
  into.wires.push(...held.wires);
  for (const [id, each] of held.holders) {
    into.holders.set(id, each);
  }
}

/** The height of a frame's heading, in pixels. */
const headOf = ({ rem, far }: StageLayout) => (far ? STAGE_ROOM.far : STAGE_ROOM.near).head * rem;

/** The wires of a stage, in its colour, or those that leave it for another stage. */
const drawnIn = (
  wires: EditorWire[],
  colour: string | undefined,
  zIndex: number,
  crosses: boolean,
): Edge<DrawnWire>[] =>
  toEdges(wires).map((edge) => ({
    ...edge,
    type: WIRE_EDGE_TYPE,
    zIndex,
    markerEnd: { type: MarkerType.ArrowClosed, color: colour },
    style: { stroke: colour },
    data: { crosses },
  }));

/** Lays out what a frame holds, in its stage's colour. A folded or an empty frame holds nothing. */
function flowed(
  frame: EditorNode,
  colour: string | undefined,
  depth: number,
  given: StageLayout,
): FlowedFrame {
  const nodes = given.open.includes(frame.id) ? inOrder(frame.nodes ?? [], given.order) : [];
  const wires = nodes.length > 0 ? (frame.wires ?? []) : [];
  const inner = new Map(
    nodes
      .filter((node) => node.nodes !== undefined)
      .map((node) => [node.id, flowed(node, colour, depth + 1, given)]),
  );
  const { places, adds, size } = placesIn(frame, nodes, inner, given);
  const sidesOf = sidesIn(wires, nodes);
  const held: FlowedFrame = {
    nodes: [],
    // Vue Flow draws a frame's boxes one level above the frame, and its wires go there too.
    edges: drawnIn(wires, colour, depth, false),
    holders: new Map(nodes.map((node) => [node.id, { node, holder: frame.id }])),
    wires: [...wires],
    size,
    adds,
  };
  for (const node of nodes) {
    const { x, y, width, height } = places.get(node.id)!;
    const sides = sidesOf(node.id);
    const within = inner.get(node.id);
    held.nodes.push({
      id: node.id,
      type: within === undefined ? EDITOR_NODE_TYPE : FRAME_NODE_TYPE,
      position: { x, y },
      class: node.muted === true ? MUTED_NODE : undefined,
      parentNode: frame.id,
      // Vue Flow keeps a level that a layout before gave, so each one gives its own.
      zIndex: 0,
      sourcePosition: sides.output,
      targetPosition: sides.input,
      data: {
        node,
        kind: kindOf(given.kinds, node),
        offset: { x, y },
        staged: {
          size: { width, height },
          head: headOf(given),
          rem: given.rem,
          colour,
          sides,
          adds: within?.adds,
        },
      },
    });
    if (within !== undefined) {
      takeIn(held, within);
    }
  }
  return held;
}

/** The frames round a box, from its own out to its stage. */
function framesRound(id: string, holders: Map<string, HeldNode>): string[] {
  const holder = holders.get(id)?.holder;
  return holder === undefined ? [] : [holder, ...framesRound(holder, holders)];
}

/**
 * Lays out a network of stages, in the order that its nodes have. The network's own wires join what
 * the stages hold, where both ends draw. A wire between two stages themselves does not draw, since
 * the fat arrow stands for it.
 */
export function layStages(stages: Network, given: StageLayout): LaidOutNetwork {
  const rows = stages.nodes.map((node) => ({ node, held: flowed(node, node.colour, 1, given) }));
  const height = Math.max(0, ...rows.map(({ held }) => held.size.height));
  const laid: LaidOutNetwork = {
    nodes: [],
    edges: [],
    holders: new Map(),
    wires: [],
    box: { x: 0, y: 0, width: 0, height },
  };
  let x = 0;
  for (const [at, { node, held }] of rows.entries()) {
    const kind = kindOf(given.kinds, node);
    const look = { head: headOf(given), rem: given.rem, colour: node.colour };
    const position = { x, y: 0 };
    const size = { width: held.size.width, height };
    laid.holders.set(node.id, { node, holder: undefined });
    laid.nodes.push({
      id: node.id,
      type: FRAME_NODE_TYPE,
      position,
      class: node.muted === true ? MUTED_NODE : undefined,
      data: {
        node,
        kind,
        offset: position,
        staged: { ...look, size, stage: true, adds: held.adds },
      },
    });
    takeIn(laid, held);
    x += size.width;
    laid.box.width = x;
    const next = rows[at + 1]?.node;
    if (next !== undefined) {
      const gap = { x, y: 0 };
      const width = STAGE_ROOM.stages * given.rem;
      laid.nodes.push({
        id: `${node.id}-to-${next.id}`,
        type: ARROW_NODE_TYPE,
        position: gap,
        data: { node, kind, offset: gap, staged: { ...look, size: { width, height }, next } },
      });
      x += width;
    }
  }
  for (const wire of stages.wires) {
    const [from, to] = [wire.from, wire.to].map(({ node }) => framesRound(node, laid.holders));
    const stage = laid.holders.get(from!.at(-1) ?? '');
    if (stage !== undefined && to!.length > 0) {
      const level = Math.max(from!.length, to!.length);
      const crosses = from!.at(-1) !== to!.at(-1);
      laid.edges.push(...drawnIn([wire], stage.node.colour, level, crosses));
      laid.wires.push(wire);
    }
  }
  return laid;
}

/** Where each box and each stage of a layout sits, from the corner of the row. */
export interface StageRects {
  /** The box of each stage's frame, in the row's order. */
  stages: Rect[];
  /** The place of each box, by its id. */
  boxes: Map<string, Rect>;
}

/** Reads where each stage and each box of a layout sits. */
export function rectsOf(nodes: Node<PlacedNode>[]): StageRects {
  const every = new Map(nodes.map((node) => [node.id, node]));
  const cornerOf = ({ position, parentNode }: Node<PlacedNode>): XYPosition => {
    const from = parentNode === undefined ? { x: 0, y: 0 } : cornerOf(every.get(parentNode)!);
    return { x: from.x + position.x, y: from.y + position.y };
  };
  const rects: StageRects = { stages: [], boxes: new Map() };
  for (const node of nodes) {
    const { id, type, data } = node;
    const rect = { ...cornerOf(node), ...data!.staged!.size };
    if (data!.staged!.stage === true) {
      rects.stages.push(rect);
    } else if (type === EDITOR_NODE_TYPE) {
      rects.boxes.set(id, rect);
    }
  }
  return rects;
}
