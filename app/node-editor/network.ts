import { MarkerType } from '@xyflow/vue';
import type { Edge, Node, Viewport, XYPosition } from '@xyflow/vue';
import type { DrawnWire } from './stage-layout.ts';
import type { EditorNode, EditorWire, NodeKind } from './types.ts';

/** Whether a network holds a node, in its groups too. */
export const holds = (nodes: EditorNode[], id: string): boolean =>
  nodes.some((node) => node.id === id || holds(node.nodes ?? [], id));

/** The Vue Flow node type that a step, a list, or a group outside a stage draws as. */
export const EDITOR_NODE_TYPE = 'editor';

/** How far a node moves for one press of Alt with an arrow key, in Vue Flow's pixels. */
export const KEY_STEP = 20;

/**
 * How far the network zooms out and in, unless its parent says: far enough out that a long network
 * fits whole in a narrow side bar.
 */
export const ZOOM_RANGE = { min: 0.01, max: 2 };

/** The room that a fit leaves at each side of the network, as a share of the pane. */
export const FIT_OPTIONS = { padding: '4.5%' } as const;

/** The size of the map of the network: Vue Flow's own, and half of it in a narrow pane. */
export const MAP_SIZE = { wide: { width: 200, height: 150 }, narrow: { width: 100, height: 75 } };

/** The widest pane that the map halves in, so it leaves the labels in view: Tailwind's `sm`. */
export const NARROW_PANE = 640;

/** The frame that a node draws in, in the network and in the list form. */
export const NODE_FRAME = 'flex rounded-lg border bg-default text-default';

/** The border of a node's frame: a ring while the node is chosen, and dashed while it is bypassed. */
export function nodeBorder(chosen: boolean, bypassed: boolean): string {
  if (chosen) {
    return 'border-primary ring-1 ring-primary';
  }
  return bypassed ? 'border-dashed border-warning' : 'border-accented';
}

/** The classes a muted node draws with: all of its text takes the quietest colour that still reads. */
export const MUTED_NODE =
  '[--ui-text:var(--ui-text-dimmed)] [--ui-text-muted:var(--ui-text-dimmed)] [--ui-text-highlighted:var(--ui-text-dimmed)]';

/** The colour of a node's edge in a stage: the stage's own, or a grey where the node is muted. */
export const stageEdge = ({ muted }: EditorNode, colour: string | undefined) =>
  muted === true ? 'var(--ui-border-accented)' : colour;

/**
 * A stage's colour as a line on the page, which reads there in light mode too: a pale colour takes
 * some of the text's own. The theme sets how much.
 */
export const stageLine = (colour: string) =>
  `color-mix(in oklab, ${colour} var(--stage-share), var(--ui-text-highlighted))`;

/** The class a muted wire draws with. */
export const MUTED_WIRE = 'opacity-40';

/** What each drawn node carries: the node itself and its kind. */
export type DrawnNode = {
  node: EditorNode;
  kind: NodeKind;
};

/** One network: the nodes and the wires at one level. */
export interface Network {
  nodes: EditorNode[];
  wires: EditorWire[];
}

/** The group nodes along a path, from the top network down: none past the first id it can't find. */
export function groupsOn(network: Network, path: string[]): EditorNode[] {
  const groups: EditorNode[] = [];
  let nodes = network.nodes;
  for (const id of path) {
    const group = nodes.find((node) => node.id === id && node.nodes !== undefined);
    if (group === undefined) {
      break;
    }
    groups.push(group);
    nodes = group.nodes!;
  }
  return groups;
}

/** The network that a path of group ids opens: the top network for an empty path. */
export function networkAt(network: Network, path: string[]): Network {
  const group = groupsOn(network, path).at(-1);
  return group === undefined ? network : { nodes: group.nodes!, wires: group.wires ?? [] };
}

/** The name that a screen reader hears for a node. */
export const spokenName = ({ spoken, label }: EditorNode): string => spoken ?? label;

/** The kind that a node names. A node whose kind the editor was not given is a bug of its caller. */
export function kindOf(kinds: NodeKind[], node: EditorNode): NodeKind {
  const kind = kinds.find(({ id }) => id === node.kind);
  if (kind === undefined) {
    throw new Error(
      `The node ${node.id} names the kind ${node.kind}, which the editor was not given.`,
    );
  }
  return kind;
}

/** Where a node sits in its network. A node outside a stage with no position is a bug of its caller. */
export function positionOf({ id, position }: EditorNode): XYPosition {
  if (position === undefined) {
    throw new Error(`The node ${id} has no position, which a node outside a stage needs.`);
  }
  return position;
}

/** A network's wires, as Vue Flow draws them. */
export function toEdges(wires: EditorWire[]): Edge<DrawnWire>[] {
  return wires.map((wire) => ({
    id: wire.id,
    source: wire.from.node,
    sourceHandle: wire.from.port,
    target: wire.to.node,
    targetHandle: wire.to.port,
    markerEnd: MarkerType.ArrowClosed,
    label: wire.label,
    class: wire.muted === true ? MUTED_WIRE : undefined,
  }));
}

/** A network's nodes and wires, as Vue Flow draws them. */
export function toFlow(
  network: Network,
  kinds: NodeKind[],
): { nodes: Node<DrawnNode>[]; edges: Edge<DrawnWire>[] } {
  return {
    nodes: network.nodes.map((node) => ({
      id: node.id,
      type: EDITOR_NODE_TYPE,
      position: positionOf(node),
      data: { node, kind: kindOf(kinds, node) },
      class: node.muted === true ? MUTED_NODE : undefined,
    })),
    edges: toEdges(network.wires),
  };
}

/** A list's rows, with the row at `from` moved to `to`. */
export function rowsMoved<Row>(rows: Row[], from: number, to: number): Row[] {
  const moved = [...rows];
  const [row] = moved.splice(from, 1);
  moved.splice(to, 0, row!);
  return moved;
}

/**
 * A network's nodes in the order that the parent gives by their ids, as Tab moves through them.
 * The nodes it leaves out follow, in their own order.
 */
export function inOrder(nodes: EditorNode[], order: string[]): EditorNode[] {
  const place = (node: EditorNode) => {
    const at = order.indexOf(node.id);
    return at === -1 ? order.length : at;
  };
  return nodes.toSorted((one, other) => place(one) - place(other));
}

/** How far a pinch zooms for one step of each wheel mode, as Vue Flow reads a pinch on the Mac. */
const PINCH_STEP = { pixel: 0.02, line: 0.5, page: 10 };

/** How far Zoom In and Zoom Out zoom at one press, as Vue Flow's own buttons do. */
export const ZOOM_STEP = 1.2;

/** The viewport at another zoom, about the point at `at`, in the pane's pixels, which stays still. */
export function zoomedAt(viewport: Viewport, at: XYPosition, zoom: number): Viewport {
  const scale = zoom / viewport.zoom;
  return {
    x: at.x - (at.x - viewport.x) * scale,
    y: at.y - (at.y - viewport.y) * scale,
    zoom,
  };
}

/**
 * The zoom after a touchpad pinch, which arrives as a wheel with Ctrl held. It stays in the range.
 * A mouse's wheel with Ctrl held arrives the same way, and one notch of it is as long as many steps
 * of a pinch. So one event zooms no further than one press of a zoom button.
 */
export function pinchedZoom(
  zoom: number,
  wheel: Pick<WheelEvent, 'deltaY' | 'deltaMode'>,
  range: { min: number; max: number },
): number {
  const step = [PINCH_STEP.pixel, PINCH_STEP.line, PINCH_STEP.page][wheel.deltaMode]!;
  const by = Math.min(ZOOM_STEP, Math.max(1 / ZOOM_STEP, 2 ** (-wheel.deltaY * step)));
  return Math.min(range.max, Math.max(range.min, zoom * by));
}

/** The viewport after a touchpad pinch, which zooms about the pointer at `at`. */
export function pinchedAt(
  viewport: Viewport,
  at: XYPosition,
  wheel: Pick<WheelEvent, 'deltaY' | 'deltaMode'>,
  range: { min: number; max: number },
): Viewport {
  return zoomedAt(viewport, at, pinchedZoom(viewport.zoom, wheel, range));
}
