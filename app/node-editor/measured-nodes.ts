/**
 * Vue Flow forgets where the ports of a node are as a new layout gives the node with no size, and
 * draws none of its wires until it measures the node again.
 */
import { useVueFlowStore } from '@xyflow/vue';
import { computed, toRaw } from 'vue';
import type { Ref } from 'vue';
import type { LaidOutNetwork } from './expand.ts';

/** The nodes of each layout, each with the size that Vue Flow last measured it at. */
export function useMeasuredNodes(flow: Readonly<Ref<LaidOutNetwork>>) {
  const { nodeLookup } = useVueFlowStore();
  return computed(() => {
    // Only a new layout gives new nodes, and not each size that Vue Flow measures.
    const known = toRaw(nodeLookup);
    return flow.value.nodes.map((node) => ({ ...node, measured: known.get(node.id)?.measured }));
  });
}
