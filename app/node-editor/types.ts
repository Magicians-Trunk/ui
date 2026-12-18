import type { XYPosition } from '@vue-flow/core';

/** One port of a node kind, where a wire comes in or goes out. */
export interface NodePort {
  id: string;
  /** The port's name, as a screen reader says it, such as "Input". */
  label: string;
}

/**
 * How a node kind is drawn: a step, a group that holds a network of its own, or a list of ordered
 * rows.
 *
 * @public
 */
export type NodeForm = 'step' | 'group' | 'list';

/** A kind of node: its name, its form and its ports. Each node names its kind by `id`. */
export interface NodeKind {
  id: string;
  /** The kind's name, as a screen reader says it after a node's label. */
  label: string;
  form: NodeForm;
  inputs: NodePort[];
  outputs: NodePort[];
  /** Whether its nodes carry the bypass and display flags. */
  flags: boolean;
}

/** One row of a list node, with a bypass of its own. */
export interface NodeRow {
  id: string;
  label: string;
  bypassed: boolean;
}

/**
 * One node of a network. Its id is unique in the whole network, its groups' networks included.
 * A group node holds its own network in `nodes` and `wires`. A list node holds its `rows`, in
 * order.
 */
export interface EditorNode {
  id: string;
  /** The id of its `NodeKind`. */
  kind: string;
  label: string;
  /** A short line under the label, such as what the node holds. */
  detail?: string;
  /** A mark the node carries, such as one that says another tool runs it differently. */
  mark?: string;
  position: XYPosition;
  /** The node's width in rem, where it draws wider or narrower than the editor's own `w-48`. */
  width?: number;
  bypassed: boolean;
  displayed: boolean;
  /** Why the person can't use the node, where they can't. Its controls stay, disabled. */
  unavailable?: string;
  /** Why the person can't bypass the node, where they can't. Its bypass flag stays, disabled. */
  bypassUnavailable?: string;
  /** Whether the node draws muted, such as one that no longer counts. */
  muted?: boolean;
  /**
   * What the node's open action does, as its tooltip says it, such as "Opens Code review for docs
   * in a tab". A node with one opens on Enter, and the editor emits `open` for the parent to act.
   */
  opens?: string;
  rows?: NodeRow[];
  nodes?: EditorNode[];
  wires?: EditorWire[];
}

/** One end of a wire: a node and one of its ports. */
export interface WireEnd {
  node: string;
  port: string;
}

/** A wire from an output port to an input port. */
export interface EditorWire {
  id: string;
  from: WireEnd;
  to: WireEnd;
  /** What the wire says along it, such as when it carries the output on. */
  label?: string;
  /** Whether the wire draws muted, such as one that no longer counts. */
  muted?: boolean;
}

/** Which way the network runs: inputs on the left and outputs on the right, or top and bottom. */
export type NetworkDirection = 'right' | 'down';
