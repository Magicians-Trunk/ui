import { MarkerType } from '@vue-flow/core';
import type { Edge, Node, ViewportTransform } from '@vue-flow/core';
import type { EditorNode, EditorWire, NodeKind } from './types.ts';

/** The Vue Flow node type that every node of the editor draws as. */
const EDITOR_NODE_TYPE = 'editor';

/** How far a node moves for one press of Alt with an arrow key, in Vue Flow's pixels. */
export const KEY_STEP = 20;

/**
 * How far the network zooms out and in, unless its parent says: far enough out that a long network
 * fits whole in a narrow side bar.
 */
export const ZOOM_RANGE = { min: 0.01, max: 2 };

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

/** The class a muted node draws with. */
export const MUTED_NODE = 'opacity-50';

/** The class a muted wire draws with. */
export const MUTED_WIRE = 'opacity-40';

/** What each drawn node carries: the node itself and its kind. */
export interface DrawnNode {
  node: EditorNode;
  kind: NodeKind;
}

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

/** A network's nodes and wires, as Vue Flow draws them. */
export function toFlow(
  network: Network,
  kinds: NodeKind[],
): { nodes: Node<DrawnNode>[]; edges: Edge[] } {
  return {
    nodes: network.nodes.map((node) => ({
      id: node.id,
      type: EDITOR_NODE_TYPE,
      position: node.position,
      data: { node, kind: kindOf(kinds, node) },
      class: node.muted === true ? MUTED_NODE : undefined,
    })),
    edges: network.wires.map((wire) => ({
      id: wire.id,
      source: wire.from.node,
      sourceHandle: wire.from.port,
      target: wire.to.node,
      targetHandle: wire.to.port,
      markerEnd: MarkerType.ArrowClosed,
      label: wire.label,
      class: wire.muted === true ? MUTED_WIRE : undefined,
    })),
  };
}

/** The ids of a list's rows, with the row at `from` moved to `to`. */
export function rowsMoved(ids: string[], from: number, to: number): string[] {
  const moved = [...ids];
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

/**
 * The viewport after a touchpad pinch, which arrives as a wheel with Ctrl held: it zooms about
 * the pointer at `at`, in the pane's pixels, and stays in the zoom range.
 */
export function pinchedAt(
  viewport: ViewportTransform,
  at: { x: number; y: number },
  wheel: Pick<WheelEvent, 'deltaY' | 'deltaMode'>,
  range: { min: number; max: number },
): ViewportTransform {
  const step = [PINCH_STEP.pixel, PINCH_STEP.line, PINCH_STEP.page][wheel.deltaMode]!;
  const zoom = Math.min(
    range.max,
    Math.max(range.min, viewport.zoom * 2 ** (-wheel.deltaY * step)),
  );
  const scale = zoom / viewport.zoom;
  return {
    x: at.x - (at.x - viewport.x) * scale,
    y: at.y - (at.y - viewport.y) * scale,
    zoom,
  };
}
