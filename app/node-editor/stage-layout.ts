/**
 * The layout of a network of stages. Each stage is a frame, and the frames follow one another along
 * the main axis, from left to right or from top to bottom. On the axis across it, they share one
 * edge and one size. The boxes of a frame flow down its columns from the top, with the same gap
 * between each, and a frame can hold frames. A fat arrow stands between each stage and the next.
 */
import { MarkerType, Position } from '@vue-flow/core';
import type { Dimensions, Edge, Node, Rect, XYPosition } from '@vue-flow/core';
import type { HeldNode, LaidOutNetwork, PlacedNode } from './expand.ts';
import { EDITOR_NODE_TYPE, MUTED_NODE, inOrder, kindOf, toEdges } from './network.ts';
import type { Network } from './network.ts';
import { wireWay } from './stage-wires.ts';
import type { EditorNode, EditorWire, NetworkDirection, NodeKind } from './types.ts';

/** The Vue Flow node types that a frame and a fat arrow draw as. */
const FRAME_NODE_TYPE = 'frame';
const ARROW_NODE_TYPE = 'arrow';
/** The Vue Flow edge type that a wire over stages draws as. */
const WIRE_EDGE_TYPE = 'wire';

/** The main axis of each direction, which the stages follow one another on, and the one across it. */
export const AXES = {
  right: { along: 'x', length: 'width', across: 'y', breadth: 'height' },
  down: { along: 'y', length: 'height', across: 'x', breadth: 'width' },
} as const satisfies Record<
  NetworkDirection,
  {
    along: keyof XYPosition;
    length: keyof Dimensions;
    across: keyof XYPosition;
    breadth: keyof Dimensions;
  }
>;

/** The zoom below which each box shows only its title. */
export const FAR_ZOOM = 0.5;

/** The room that each part of the layout takes, in rem. */
export const STAGE_ROOM = {
  /** The width of a box that gives none, and of a frame that shows no box, at a size to read. */
  box: 12,
  /** Under a box or a frame's last box, where the buttons that add a node stand. */
  adds: 1.75,
  /**
   * At a size to read: between a frame's edge and its boxes, between two columns, between two
   * stages, where the fat arrow stands, a frame's heading, and between two boxes of a column.
   */
  near: { pad: 2, columns: 4, stages: 8, head: 3.5, gap: 2.5 },
  /** The same zoomed out, where a rem of the layout is half a rem on the screen. */
  far: { pad: 1.25, columns: 1, stages: 2.5, head: 5.5, gap: 1 },
  /** The same where each stage stacks its boxes, as the stages don't fit the pane otherwise. */
  stacked: { pad: 0.5, columns: 1, stages: 1.5, head: 5.5, gap: 1 },
  /**
   * Between two stages zoomed out, one under the other: enough for a wire that crosses to the side
   * there, clear of the frame and of the fat arrow.
   */
  crossed: 4,
  /** Between the edge of a stage's frame and a wire in its margin, clear of the frame's heading. */
  margin: 0.5,
  /**
   * A box zoomed out: the least width, the height, how much higher it is where it shows the count of
   * its marks, and the margins round its title.
   */
  title: { least: 13, height: 6.5, count: 2.5, margin: 1.25 },
};

/** How the boxes draw zoomed out, with each length in pixels. Every box has one size. */
export interface FarLook {
  box: Dimensions;
  /** The font size of every title. */
  title: number;
  /** Whether each stage stacks its boxes in one column, whatever columns they name. */
  stacked: boolean;
}

/** What a stage layout reads besides the network. */
export interface StageLayout {
  /** Which way the stages follow one another: from left to right, unless given. */
  direction?: NetworkDirection | undefined;
  kinds: NodeKind[];
  /** The ids of the nodes in the Tab order, which the boxes of each column follow too. */
  order: string[];
  /** The ids of the frames that are open. */
  open: readonly string[];
  /** The size of each box as the editor measured it. */
  heads: Readonly<Record<string, Dimensions>>;
  /** A rem in Vue Flow's pixels. */
  rem: number;
  /** The one size of the boxes and their titles, where the boxes show only those. */
  far?: FarLook;
}

/** What a wire over stages carries. */
export interface DrawnWire {
  /** Whether the wire goes from one stage to another, so it draws only on the lit path. */
  crosses: boolean;
  /** The points that the wire goes through, where it goes round the boxes between two stages. */
  way?: XYPosition[];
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

/** The room that the parts of a layout take, in rem. */
function roomIn({ far, direction }: StageLayout) {
  if (far !== undefined && direction === 'down') {
    return { ...STAGE_ROOM.far, stages: STAGE_ROOM.crossed };
  }
  if (far === undefined) {
    return STAGE_ROOM.near;
  }
  return far.stacked ? STAGE_ROOM.stacked : STAGE_ROOM.far;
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
function sidesIn(wires: EditorWire[], nodes: EditorNode[], stacked: boolean) {
  const column = new Map(nodes.map((node) => [node.id, stacked ? 0 : (node.column ?? 0)]));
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
  const { head, gap, columns, ...room } = roomIn(given);
  const pad = room.pad * rem;
  const sizeOf = (node: EditorNode): Dimensions =>
    inner.get(node.id)?.size ??
    far?.box ?? {
      width: (node.width ?? STAGE_ROOM.box) * rem,
      height: heads[node.id]?.height ?? 0,
    };
  /** The room that the buttons of a node take, which no box shows zoomed out. */
  const roomOf = ({ adds = [] }: EditorNode) =>
    far || adds.length === 0 ? 0 : STAGE_ROOM.adds * rem;
  const places = new Map<string, Rect>();
  let x = pad;
  let right = far ? far.box.width + 2 * pad : STAGE_ROOM.box * rem;
  let bottom = head * rem;
  let first: number | undefined;
  const beside = columnsOf(nodes);
  for (const column of far?.stacked && nodes.length > 0 ? [beside.flat()] : beside) {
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
    x += width + columns * rem;
  }
  const adds = { x: pad, y: first ?? bottom };
  const under = given.open.includes(frame.id) ? roomOf(frame) : 0;
  if (under > 0) {
    bottom = Math.max(bottom, adds.y + under + pad);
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
const headOf = (given: StageLayout) => roomIn(given).head * given.rem;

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
  const sidesOf = sidesIn(wires, nodes, given.far?.stacked === true);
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
          title: given.far?.title,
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
 * Draws the wires of a network of stages. A wire from one stage to another goes round the boxes where
 * the stages run from top to bottom.
 */
function drawWires(laid: LaidOutNetwork, wires: EditorWire[], given: StageLayout) {
  const runsDown = given.direction === 'down';
  const rects = placesOf(laid.nodes);
  const holderOf = (id: string) => laid.holders.get(id)!.holder;
  const { pad, columns, stages: between } = roomIn(given);
  const room = {
    pad: pad * given.rem,
    columns: columns * given.rem,
    stages: between * given.rem,
    margin: STAGE_ROOM.margin * given.rem,
  };
  for (const wire of wires) {
    const [from, to] = [wire.from, wire.to].map(({ node }) => framesRound(node, laid.holders));
    const stage = laid.holders.get(from!.at(-1) ?? '');
    if (stage !== undefined && to!.length > 0) {
      const level = Math.max(from!.length, to!.length);
      const crosses = from!.at(-1) !== to!.at(-1);
      const [edge] = drawnIn([wire], stage.node.colour, level, crosses);
      const way =
        crosses && runsDown
          ? wireWay(wire.from.node, wire.to.node, { rects, holderOf }, room)
          : undefined;
      laid.edges.push(way === undefined ? edge! : { ...edge!, data: { crosses, way } });
      laid.wires.push(wire);
    }
  }
}

/**
 * Lays out a network of stages, in the order that its nodes have. The network's own wires join what
 * the stages hold, where both ends draw. A wire between two stages themselves does not draw, since
 * the fat arrow stands for it.
 */
export function layStages(stages: Network, given: StageLayout): LaidOutNetwork {
  const rows = stages.nodes.map((node) => ({ node, held: flowed(node, node.colour, 1, given) }));
  const { along, length, breadth } = AXES[given.direction ?? 'right'];
  const across = Math.max(0, ...rows.map(({ held }) => held.size[breadth]));
  const laid: LaidOutNetwork = {
    nodes: [],
    edges: [],
    holders: new Map(),
    wires: [],
    box: { x: 0, y: 0, width: 0, height: 0, [breadth]: across },
  };
  let from = 0;
  for (const [at, { node, held }] of rows.entries()) {
    const kind = kindOf(given.kinds, node);
    const look = { head: headOf(given), title: given.far?.title, colour: node.colour };
    const position = { x: 0, y: 0, [along]: from };
    const size = { ...held.size, [breadth]: across };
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
    from += size[length];
    laid.box[length] = from;
    const next = rows[at + 1]?.node;
    if (next !== undefined) {
      const gap = { x: 0, y: 0, [along]: from };
      const room = roomIn(given).stages * given.rem;
      laid.nodes.push({
        id: `${node.id}-to-${next.id}`,
        type: ARROW_NODE_TYPE,
        position: gap,
        data: {
          node,
          kind,
          offset: gap,
          staged: { ...look, size: { ...size, [length]: room }, next },
        },
      });
      from += room;
    }
  }
  drawWires(laid, stages.wires, given);
  return laid;
}

/** How broad a fat arrow is across its way, as a share of the length of the gap it stands in. */
export const BROAD = 1.25;

/** Where each box and each stage of a layout sits, from the corner of the first. */
export interface StageRects {
  /** The box of each stage's frame, in the row's order. */
  stages: Rect[];
  /** The id of each stage, in the same order. */
  ids: string[];
  /** The place of each box, by its id. */
  boxes: Map<string, Rect>;
}

/** Where a node of a layout sits, from the layout's own corner. `every` holds the nodes by their ids. */
function cornerOf(
  { position, parentNode }: Node<PlacedNode>,
  every: Map<string, Node<PlacedNode>>,
): XYPosition {
  const from = parentNode === undefined ? { x: 0, y: 0 } : cornerOf(every.get(parentNode)!, every);
  return { x: from.x + position.x, y: from.y + position.y };
}

/** Where the corner of a node of a layout is, by its id. */
export function cornerIn(nodes: Node<PlacedNode>[], id: string): XYPosition {
  const every = new Map(nodes.map((node) => [node.id, node]));
  return cornerOf(every.get(id)!, every);
}

/** Where each node of a layout sits, by its id, from the layout's own corner. */
function placesOf(nodes: Node<PlacedNode>[]): Map<string, Rect> {
  const every = new Map(nodes.map((node) => [node.id, node]));
  return new Map(
    nodes.map((node) => [node.id, { ...cornerOf(node, every), ...node.data!.staged!.size }]),
  );
}

/** Reads where each stage and each box of a layout sits. */
export function rectsOf(nodes: Node<PlacedNode>[]): StageRects {
  const places = placesOf(nodes);
  const rects: StageRects = { stages: [], ids: [], boxes: new Map() };
  for (const { id, type, data } of nodes) {
    const rect = places.get(id)!;
    if (data!.staged!.stage === true) {
      rects.stages.push(rect);
      rects.ids.push(id);
    } else if (type === EDITOR_NODE_TYPE) {
      rects.boxes.set(id, rect);
    }
  }
  return rects;
}
