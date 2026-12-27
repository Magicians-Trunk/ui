/**
 * The press under way in the node editor. A box that lists its rows anew changes its height, and
 * moves what stands under it. So it waits for a press to end, or the click would miss its control.
 */
import { onBeforeUnmount } from 'vue';
import type { Ref } from 'vue';
import { isElement } from '../windowing/follow-press.ts';

/** Hears each press in the editor, which gives `pressed` to its `pane`. */
export function usePress(pane: Readonly<Ref<HTMLElement | null>>) {
  let held = false;
  let waiting: (() => void)[] = [];
  /** Lets go of the window that the press is in. */
  let forget: (() => void) | undefined;
  /** Ends the press. */
  function end() {
    held = false;
    const now = waiting;
    waiting = [];
    for (const then of now) {
      then();
    }
  }
  const ENDS = ['pointerup', 'pointercancel'];
  const listen = { capture: true, once: true };
  onBeforeUnmount(() => forget?.());
  return {
    /** Starts a press. */
    pressed() {
      held = true;
      forget?.();
      const view = pane.value!.ownerDocument.defaultView!;
      // The browser sends the click of the press right after its end.
      const released = () => view.setTimeout(end);
      for (const type of ENDS) {
        view.addEventListener(type, released, listen);
      }
      forget = () => ENDS.forEach((type) => view.removeEventListener(type, released, listen));
    },
    /** Runs `then` now, or once the press under way has ended with its click. */
    afterPress(then: () => void) {
      if (held) {
        waiting.push(then);
      } else {
        then();
      }
    },
  };
}

/** What takes a press as its own in a form. */
const FIELDS = 'input, select, textarea, [role=combobox]';

/** Keeps a press on a field from the network, so a drag in it chooses text and pans nothing. */
function keepOwnPress(event: Event) {
  if (isElement(event.target) && event.target.closest(FIELDS) !== null) {
    event.stopPropagation();
  }
}

/** The listeners that keep each press on a field from the network. */
export const OWN_PRESS = {
  /** Keeps a press of the mouse. */
  mousedown: keepOwnPress,
  /** Keeps a touch. */
  touchstart: keepOwnPress,
  /** Keeps a double click, which zooms the network. */
  dblclick: keepOwnPress,
};
