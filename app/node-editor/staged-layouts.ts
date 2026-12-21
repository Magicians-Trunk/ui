/** The two layouts of a network of stages: at a size to read, and zoomed out to the titles. */
import type { Dimensions, Rect } from '@vue-flow/core';
import { computed, onMounted } from 'vue';
import type { Ref } from 'vue';
import { remIn } from '../windowing/press.ts';
import type { LaidOutNetwork, StagedLook } from './expand.ts';
import { heldStill, nodesById, withPlace } from './move-place.ts';
import type { PlacedMove } from './move-place.ts';
import type { Network } from './network.ts';
import { layStages, rectsOf } from './stage-layout.ts';
import type { MovePlace, NodeKind } from './types.ts';

/** A network that draws nothing, before the page says how large a rem is. */
const NOTHING: LaidOutNetwork = {
  nodes: [],
  edges: [],
  holders: new Map(),
  wires: [],
  box: { x: 0, y: 0, width: 0, height: 0 },
};

/** The look of each box that the last layout gave, by its id. */
type Looks = Map<string, StagedLook>;

/**
 * Gives each box the look that it had, where a new layout gives it an equal one. So a change in
 * one box draws that box again, and not the others.
 */
function keepLooks(laid: LaidOutNetwork, before: Looks) {
  for (const { id, data } of laid.nodes) {
    // A fat arrow's look holds the stage that it goes on to, which changes with what it holds.
    if (data!.staged!.next !== undefined) {
      continue;
    }
    const kept = before.get(id);
    if (kept !== undefined && JSON.stringify(kept) === JSON.stringify(data!.staged)) {
      data!.staged = kept;
    }
    before.set(id, data!.staged!);
  }
  return laid;
}

/**
 * The stages laid out at a size to read, and zoomed out to their titles, once a rem is known. While
 * a node moves, they show it at the place it would land.
 */
export function useStagedLayouts(
  props: { kinds: NodeKind[]; order: string[] },
  network: Readonly<Ref<Network>>,
  expanded: Readonly<Ref<string[]>>,
  heads: Readonly<Ref<Record<string, Dimensions>>>,
  rem: Ref<number>,
  placed: Readonly<Ref<PlacedMove | undefined>>,
) {
  onMounted(() => (rem.value = remIn(document)));
  const lay = (stages: Network, order: string[], far: boolean) =>
    layStages(stages, {
      kinds: props.kinds,
      order,
      open: expanded.value,
      heads: heads.value,
      rem: rem.value,
      far,
    });
  /** The stages with a node at a place, each box in its order there. */
  const layAt = ({ frames }: MovePlace, far: boolean) =>
    lay(
      withPlace(network.value, frames),
      [...frames.flatMap(({ nodes }) => nodes.map(({ id }) => id)), ...props.order],
      far,
    );
  const laidOut = (far: boolean) => {
    const looks: Looks = new Map();
    const still = computed(() =>
      rem.value === 0 ? NOTHING : lay(network.value, props.order, far),
    );
    return computed(() => {
      const move = placed.value;
      const laid =
        move === undefined
          ? still.value
          : heldStill(layAt(move.place, far), still.value, nodesById(network.value.nodes), move);
      return keepLooks(laid, looks);
    });
  };
  return {
    near: laidOut(false),
    far: laidOut(true),
    /** Where a box sits with a node at a place, or nothing where a folded frame holds it. */
    rectAt: (box: string, place: MovePlace, far: boolean): Rect | undefined =>
      rectsOf(layAt(place, far).nodes).boxes.get(box),
  };
}
