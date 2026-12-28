/** What a pinch, a wheel and a focus that a key moves do to the network's pane. */
import { useVueFlow } from '@vue-flow/core';
import type { XYPosition } from '@vue-flow/core';
import type { Ref } from 'vue';
import { onMac } from '../platform/on-mac.ts';
import { remIn } from '../theme/rem.ts';
import { isElement } from '../windowing/follow-press.ts';
import { useBoxKeys } from './box-keys.ts';
import type { LaidOutNetwork } from './expand.ts';
import type { Glide } from './glide.ts';
import { pinchedAt } from './network.ts';

/** The least that a stretch moves to show in another, from its start where it is the longer one. */
export function shift([from, to]: [number, number], [start, end]: [number, number]): number {
  if (from < start) {
    return start - from;
  }
  return to > end ? Math.max(end - to, start - from) : 0;
}

/** The least that an element moves to show in the pane, clear of its edges. */
function shiftInto(element: Element, pane: HTMLElement): XYPosition {
  const focused = element.getBoundingClientRect();
  const box = pane.getBoundingClientRect();
  const margin = remIn(element.ownerDocument);
  return {
    x: shift([focused.left, focused.right], [box.left + margin, box.right - margin]),
    y: shift([focused.top, focused.bottom], [box.top + margin, box.bottom - margin]),
  };
}

/**
 * Zooms and pans the network that `pane` shows, laid out as `flow` has it. `zoomStages` zooms a
 * network of stages.
 */
export function usePaneGestures(
  props: { stages: boolean; scrollPans: boolean; minZoom: number; maxZoom: number },
  pane: Readonly<Ref<HTMLElement | null>>,
  zoomStages: (event: WheelEvent, point: XYPosition) => void,
  glide: Glide,
  flow: Readonly<Ref<LaidOutNetwork>>,
) {
  const { viewport } = useVueFlow();
  const boxKeys = useBoxKeys(props, pane, () => flow.value.nodes);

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
    glide.jump(pinchedAt(viewport.value, point, event, { min: props.minZoom, max: props.maxZoom }));
  }

  /**
   * Pans the network by the least that shows what a key gave the focus in it, since the browser can't
   * scroll the pane to it. The buttons over the network stay where they are. A glide stops for it.
   */
  function showFocus() {
    const active = pane.value!.ownerDocument.activeElement!;
    if (active.closest('.vue-flow__node') === null) {
      return;
    }
    glide.stop();
    const by = shiftInto(active, pane.value!);
    if (by.x !== 0 || by.y !== 0) {
      const { x, y, zoom } = viewport.value;
      glide.jump({ x: x + by.x, y: y + by.y, zoom });
    }
  }

  /** Whether the person's last press in the pane was a key. A pointer is on what it gives the focus. */
  let byKey = false;
  /** How many times the view had gone somewhere at that press. */
  let asked = 0;

  /** Hears a press of a key in the pane. Over stages, an arrow key or Tab can move the focus. */
  function keyed(event: KeyboardEvent) {
    byKey = true;
    asked = glide.asked();
    boxKeys.pressed(event);
  }

  function pointed({ target }: PointerEvent) {
    byKey = false;
    if (isElement(target) && target.closest('.vue-flow__panel') === null) {
      glide.stop();
    }
  }

  return {
    /** Hears a press of a key in the pane. */
    keyed,
    /** Hears a press of a pointer in the pane, which stops a glide, but not on the buttons over it. */
    pointed,
    /**
     * Shows what takes the focus after a key, such as a row of a tree that an arrow key goes to.
     * Where the key took the view somewhere, the focus follows the view, and moves nothing.
     */
    focused: () => boxKeys.focused() && byKey && asked === glide.asked() && showFocus(),
    /** Zooms the network on a pinch, or on a scroll with the key that zooms. */
    pinched,
    /** Shows what a press of Tab gave the focus, also where it came from outside the pane. */
    tabbed: showFocus,
  };
}
