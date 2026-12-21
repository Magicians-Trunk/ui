/**
 * The press under way in the node editor. A box that lists its rows anew changes its height, and
 * moves what stands under it. So it waits for a press to end, or the click would miss its control.
 */
import { onBeforeUnmount } from 'vue';

/** Hears each press in the editor, which gives `pressed` to its pane. */
export function usePress() {
  let held = false;
  let waiting: (() => void)[] = [];
  /** Ends the press, once the browser has sent its click. */
  function released() {
    setTimeout(() => {
      held = false;
      const now = waiting;
      waiting = [];
      for (const then of now) {
        then();
      }
    });
  }
  const ENDS = ['pointerup', 'pointercancel'];
  const listen = { capture: true, once: true };
  function forget() {
    for (const end of ENDS) {
      window.removeEventListener(end, released, listen);
    }
  }
  onBeforeUnmount(forget);
  return {
    /** Starts a press. */
    pressed() {
      held = true;
      forget();
      for (const end of ENDS) {
        window.addEventListener(end, released, listen);
      }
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

/** Keeps a press on a field from the network, so a drag in it chooses text and pans nothing. */
function keepOwnPress(event: Event) {
  const fields = [HTMLInputElement, HTMLSelectElement, HTMLTextAreaElement];
  if (event.composedPath().some((each) => fields.some((field) => each instanceof field))) {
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
