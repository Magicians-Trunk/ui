/** What a pinch, a wheel and a press of Tab do to the network's pane. */
import { useVueFlow } from '@vue-flow/core';
import type { XYPosition } from '@vue-flow/core';
import type { Ref } from 'vue';
import { onMac } from '../platform/on-mac.ts';
import { remIn } from '../windowing/press.ts';
import { pinchedAt } from './network.ts';

/** The least that a stretch moves to show in another, from its start where it is the longer one. */
export function shift([from, to]: [number, number], [start, end]: [number, number]): number {
  if (from < start) {
    return start - from;
  }
  return to > end ? Math.max(end - to, start - from) : 0;
}

/** Zooms and pans the network that `pane` shows. `zoomStages` zooms a network of stages. */
export function usePaneGestures(
  props: { stages: boolean; scrollPans: boolean; minZoom: number; maxZoom: number },
  pane: Readonly<Ref<HTMLElement | null>>,
  zoomStages: (event: WheelEvent, point: XYPosition) => void,
) {
  const { setViewport, viewport } = useVueFlow();

  /**
   * Zooms on a touchpad pinch off the Mac, where scroll pans. A pinch arrives as a wheel with Ctrl
   * held, which Vue Flow reads as a pinch only on the Mac, and pans with elsewhere. Over stages, it
   * zooms on the Mac too, and so does Command with a scroll there, since the boxes swap between
   * their forms and their titles under the pointer.
   */
  function pinched(event: WheelEvent) {
    const zooms = props.stages
      ? event.ctrlKey || (onMac() && event.metaKey)
      : props.scrollPans && event.ctrlKey && !onMac();
    if (!zooms) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const box = pane.value!.getBoundingClientRect();
    const point = { x: event.clientX - box.left, y: event.clientY - box.top };
    if (props.stages) {
      zoomStages(event, point);
      return;
    }
    void setViewport(
      pinchedAt(viewport.value, point, event, { min: props.minZoom, max: props.maxZoom }),
    );
  }

  /**
   * Pans the network by the least that shows what a press of Tab gave the focus in it, since the
   * browser can't scroll the pane to it. The buttons over the network stay where they are.
   */
  function tabbed() {
    const active = document.activeElement!;
    if (active.closest('.vue-flow__node') === null) {
      return;
    }
    const focused = active.getBoundingClientRect();
    const box = pane.value!.getBoundingClientRect();
    const margin = remIn(document);
    const by = {
      x: shift([focused.left, focused.right], [box.left + margin, box.right - margin]),
      y: shift([focused.top, focused.bottom], [box.top + margin, box.bottom - margin]),
    };
    if (by.x !== 0 || by.y !== 0) {
      const { x, y, zoom } = viewport.value;
      void setViewport({ x: x + by.x, y: y + by.y, zoom });
    }
  }

  return {
    /** Zooms the network on a pinch, or on a scroll with the key that zooms. */
    pinched,
    /** Pans the network to show what a press of Tab gave the focus. */
    tabbed,
  };
}
