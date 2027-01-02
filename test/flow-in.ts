/** Vue Flow as the node editor draws it. */
import type { Edge, Node, VueFlowProps } from '@xyflow/vue';
import type { VueWrapper } from '@vue/test-utils';
import type { PlacedNode } from '../app/node-editor/expand.ts';
import type { DrawnWire } from '../app/node-editor/stage-layout.ts';

type DrawnNode = Node<PlacedNode>;
type DrawnEdge = Edge<DrawnWire>;
type FlowProps = VueFlowProps<DrawnNode, DrawnEdge> & { nodes: DrawnNode[]; edges: DrawnEdge[] };

/** What a test reads of Vue Flow. Its component is a generic one, which gives a test no types. */
interface FlowIn {
  props: {
    (): FlowProps;
    <Name extends keyof FlowProps>(name: Name): FlowProps[Name];
  };
  vm: {
    /** The edges that Vue Flow took. */
    getEdges: DrawnEdge[];
    $emit: (event: string, ...given: unknown[]) => void;
  };
}

/** Finds Vue Flow in a page. */
export function flowIn(page: Pick<VueWrapper, 'findComponent'>): FlowIn {
  // On a line of its own, so its type is not read from the type that the function gives.
  const flow = page.findComponent({ name: 'VueFlow' });
  return flow;
}
