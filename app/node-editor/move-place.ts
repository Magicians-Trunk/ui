/**
 * The network with a node at a place of its move: each frame that the move changes takes its nodes
 * as the place gives them. The editor lays that network out, so the others make room.
 */
import type { Edge } from '@vue-flow/core';
import type { LaidOutNetwork } from './expand.ts';
import type { Network } from './network.ts';
import type { DrawnWire } from './stage-layout.ts';
import type { EditorNode, FrameOrder, MovePlace } from './types.ts';

/** The class of the node that the person carries, which draws over the others. */
export const CARRIED_NODE = 'carried-node';

/** The level that the carried node draws on, over every frame and box. */
const CARRIED_LEVEL = 1000;

/** A node at a place of its move. */
export interface PlacedMove {
  node: string;
  place: MovePlace;
  /** How far the node draws to the right of where the layout puts it (see: `spotsApart`). */
  aside: number;
  /** Whether the person still carries it, and has not put it down. */
  carried: boolean;
}

/** Every node of a network by its id, those in its groups included. */
export function nodesById(nodes: EditorNode[], into = new Map<string, EditorNode>()) {
  for (const node of nodes) {
    into.set(node.id, node);
    nodesById(node.nodes ?? [], into);
  }
  return into;
}

/** The network with the nodes and the wires that a place gives each frame of its move. */
export function withPlace(network: Network, frames: FrameOrder[]): Network {
  const every = nodesById(network.nodes);
  const changed = new Map(frames.map((each) => [each.frame, each]));
  const placed = (node: EditorNode): EditorNode => {
    if (node.nodes === undefined) {
      return node;
    }
    const order = changed.get(node.id);
    if (order === undefined) {
      return { ...node, nodes: node.nodes.map(placed) };
    }
    const nodes = order.nodes.flatMap(({ id, column, width }) => {
      const own = every.get(id);
      return own === undefined ? [] : [placed({ ...own, column, width: width ?? own.width })];
    });
    return { ...node, nodes, wires: order.wires };
  };
  return { nodes: network.nodes.map(placed), wires: network.wires };
}

/** A wire whose ends that are at a node go along with it, where the layout gives the wire its points. */
function wireAside(wire: Edge<DrawnWire>, moved: string, aside: number): Edge<DrawnWire> {
  const way = wire.data?.way;
  if (way === undefined || (wire.source !== moved && wire.target !== moved)) {
    return wire;
  }
  const end = wire.source === moved ? 0 : way.length - 1;
  const points = way.map((point, at) => (at === end ? { ...point, x: point.x + aside } : point));
  return { ...wire, data: { ...wire.data!, way: points } };
}

/**
 * A layout with a node at a place, as Vue Flow takes it during the move. The nodes keep the order
 * that they had, so no element moves in the page, and the grip keeps the focus and the pointer.
 * Each node is the app's own again, so no box draws again. The carried one draws over the rest.
 */
export function heldStill(
  laid: LaidOutNetwork,
  before: LaidOutNetwork,
  own: Map<string, EditorNode>,
  { node: moved, aside, carried }: PlacedMove,
): LaidOutNetwork {
  const at = new Map(before.nodes.map(({ id }, place) => [id, place]));
  const placeOf = (id: string) => at.get(id) ?? at.size;
  const nodes = laid.nodes
    .map((each) => ({
      ...each,
      ...(each.id === moved ? { position: { ...each.position, x: each.position.x + aside } } : {}),
      ...(each.id === moved && carried ? { class: CARRIED_NODE, zIndex: CARRIED_LEVEL } : {}),
      data: { ...each.data!, node: own.get(each.data!.node.id)! },
    }))
    .toSorted((one, other) => placeOf(one.id) - placeOf(other.id));
  return { ...laid, nodes, edges: laid.edges.map((wire) => wireAside(wire, moved, aside)) };
}
