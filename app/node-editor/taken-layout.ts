/**
 * Vue Flow leaves out a new set of nodes that it is given in the tick after it changed its own, as
 * where a zoom lays the stages out again while their boxes measure themselves.
 */
import { useVueFlow } from '@vue-flow/core';
import { toRaw, watch } from 'vue';
import type { Ref } from 'vue';
import type { LaidOutNetwork } from './expand.ts';

/** Gives Vue Flow each layout again where it left the layout out. */
export function useTakenLayout(flow: Readonly<Ref<LaidOutNetwork>>) {
  const { edges, nodes, setEdges, setNodes } = useVueFlow();
  watch(
    flow,
    (laid) => {
      const taken =
        nodes.value.length === laid.nodes.length &&
        edges.value.length === laid.edges.length &&
        nodes.value.every((node, at) => toRaw(node.data) === toRaw(laid.nodes[at]!.data));
      if (!taken) {
        setNodes(laid.nodes);
        setEdges(laid.edges);
      }
    },
    { flush: 'post' },
  );
}
