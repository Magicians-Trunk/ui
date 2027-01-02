/**
 * How the editor draws each type of node. A slot of Vue Flow's would make each node anew with every
 * layout, and take the focus out of its form.
 */
import type { Node, NodeProps } from '@xyflow/vue';
import { h, markRaw } from 'vue';
import type { PlacedNode } from './expand.ts';
import { EDITOR_NODE_TYPE } from './network.ts';
import type { DrawnNode } from './network.ts';
import NodeEditorArrow from './NodeEditorArrow.vue';
import NodeEditorFrame from './NodeEditorFrame.vue';
import NodeEditorNode from './NodeEditorNode.vue';
import NodeEditorSlot from './NodeEditorSlot.vue';
import { ARROW_NODE_TYPE, FRAME_NODE_TYPE } from './stage-layout.ts';

/**
 * What the body of a node that the parent draws can do.
 *
 * @public
 */
export interface BodyActions {
  /** Runs the action of the node. */
  runAction: () => void;
  /** Takes the keys of the node, so Enter runs its action. */
  keydown: (event: KeyboardEvent) => void;
}

/**
 * What the parent of the editor draws in a node.
 *
 * @public
 */
export interface NodeSlots {
  /** The whole body of a node. */
  node?: (scope: DrawnNode & BodyActions) => unknown;
  /** More of a node's body, under the editor's own. */
  contents?: (scope: DrawnNode) => unknown;
  /** A view of what a node opens, under its label. */
  view?: (scope: DrawnNode) => unknown;
}

/**
 * What Vue Flow gives the component of a node.
 *
 * @public
 */
export type Drawn = NodeProps<Node<PlacedNode>>;

/** The slots of a node that the parent fills. A node with slots draws again with its layout, so one with none gets none. */
function filled({ node: body, contents, view }: NodeSlots, { node, kind }: PlacedNode) {
  if (!body && !contents && !view) {
    return undefined;
  }
  return {
    ...(body && { default: (can: BodyActions) => body({ node, kind, ...can }) }),
    ...(contents && { contents: () => contents({ node, kind }) }),
    ...(view && { view: () => view({ node, kind }) }),
  };
}

/** The component of each type of node, with what the parent draws in `slots`. */
export const nodeTypesOf = (slots: NodeSlots) => ({
  /** A node that is no frame, with its slot during a move. */
  [EDITOR_NODE_TYPE]: markRaw(({ data }: Drawn) => [
    h(NodeEditorSlot, { node: data.node.id, colour: data.staged?.colour }),
    h(
      NodeEditorNode,
      { node: data.node, kind: data.kind, grown: data.grown, staged: data.staged },
      filled(slots, data),
    ),
  ]),
  /** The frame of a stage, or one inside it. */
  [FRAME_NODE_TYPE]: markRaw(({ data }: Drawn) =>
    h(NodeEditorFrame, { node: data.node, kind: data.kind, look: data.staged! }),
  ),
  /** The fat arrow from one stage to the next. */
  [ARROW_NODE_TYPE]: markRaw(({ data }: Drawn) =>
    h(NodeEditorArrow, { next: data.staged!.next!, look: data.staged! }),
  ),
});
