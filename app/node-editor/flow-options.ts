/** How the editor sets up Vue Flow, the same for every network. */
import { ConnectionMode } from '@xyflow/vue';
import type { Edge, EdgeProps } from '@xyflow/vue';
import { h, markRaw } from 'vue';
import NodeEditorWire from './NodeEditorWire.vue';
import type { DrawnWire } from './stage-layout.ts';

/**
 * How a wire over stages draws. A slot of Vue Flow's would draw each wire anew with the editor. Vue
 * changes the props of such a component in place, so the wire takes a new object.
 */
const EDGE_TYPES = {
  /** The wire between two nodes, which `NodeEditorWire` draws. */
  wire: markRaw((wire: EdgeProps<Edge<DrawnWire>>) => h(NodeEditorWire, { wire: { ...wire } })),
};

/**
 * What the editor sets in Vue Flow: its own wires, and a wire only from an output to an input. The
 * editor chooses, focuses and removes by itself, so Vue Flow's own ways to do so are off.
 */
export const FLOW_OPTIONS = {
  edgeTypes: EDGE_TYPES,
  connectionMode: ConnectionMode.Strict,
  connectOnClick: false,
  elementsSelectable: false,
  nodesFocusable: false,
  edgesFocusable: false,
  deleteKeyCode: null,
  // The layout gives each wire its level, so Vue Flow adds none of its own.
  zIndexMode: 'manual',
} as const;
