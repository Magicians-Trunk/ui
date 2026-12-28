/**
 * The keys and the presses of a grip, for a move with no drag. Space, Enter or a press lifts what it
 * moves, and the arrow keys move it. Space, Enter or a press on the grip puts it down where it is, and
 * a press on a place puts it down there. Escape takes it back, and so does a press anywhere else. It
 * goes back as the focus moves, as the grip leaves the page, and as a reason comes why it can't move.
 */
import type { XYPosition } from '@vue-flow/core';
import { onBeforeUnmount, watch } from 'vue';
import type { Ref } from 'vue';
import { isElement } from '../windowing/follow-press.ts';
import { remIn } from '../theme/rem.ts';
import { metrics } from '../windowing/sizes.ts';

/**
 * What the grip knows of what it moves.
 *
 * @public
 */
export interface Gripped {
  /** Whether the person carries it now. */
  carried: boolean;
  /** Why the person can't move it, where they can't. */
  reason?: string | undefined;
}

/**
 * What the keys and the presses do.
 *
 * @public
 */
export interface GripMoves {
  /** Lifts it with no drag. */
  lift: () => void;
  /** Moves it to the next place, or to the one before. */
  step: (by: 1 | -1) => void;
  /** Puts it down where it is. */
  drop: () => void;
  /** Puts it down where a press is, and says whether a place is there. */
  put: (target: HTMLElement, at: XYPosition) => boolean;
  /** Takes it back, for a reason where there is one. */
  back: (why?: string) => void;
}

/** The way that each arrow key goes through the places. */
const STEPS: Record<string, 1 | -1> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
};

/**
 * Follows the presses beside the grip while the person carries something. A press that moves is a pan
 * of the network, and leaves it lifted. Any other press in the editor does nothing else.
 */
function usePressesBeside(
  props: Gripped,
  grip: Readonly<Ref<HTMLElement | null>>,
  { put, back }: Pick<GripMoves, 'put' | 'back'>,
) {
  let from: XYPosition = { x: 0, y: 0 };
  /** Lets go of the window that the presses are heard in. */
  let leave: (() => void) | undefined;

  /** The element of a press beside the grip. */
  const beside = ({ target }: Event) =>
    isElement(target) && !grip.value!.contains(target) ? target : undefined;

  const inEditor = (target: HTMLElement) =>
    grip.value!.closest('[data-node-editor]')!.contains(target);

  /** Starts a press. In the editor, the grip keeps the focus, for the keys to go on. */
  function down(event: MouseEvent) {
    from = { x: event.clientX, y: event.clientY };
    const target = beside(event);
    if (target !== undefined && inEditor(target)) {
      event.preventDefault();
    }
  }

  function clicked(event: MouseEvent) {
    const target = beside(event);
    const at = { x: event.clientX, y: event.clientY };
    const isPan =
      Math.hypot(at.x - from.x, at.y - from.y) >=
      metrics.carryAfter * remIn(grip.value!.ownerDocument);
    if (target === undefined || event.detail === 0 || isPan) {
      return;
    }
    if (!put(target, at)) {
      back();
    }
    if (inEditor(target)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  function stop() {
    leave?.();
    leave = undefined;
  }
  function follow(carried: boolean) {
    stop();
    if (carried) {
      const view = grip.value!.ownerDocument.defaultView!;
      view.addEventListener('mousedown', down, true);
      view.addEventListener('click', clicked, true);
      leave = () => {
        view.removeEventListener('mousedown', down, true);
        view.removeEventListener('click', clicked, true);
      };
    }
  }
  watch(() => props.carried, follow);
  onBeforeUnmount(stop);
}

/** Lifts, moves and puts down what a grip moves, with the keys and with presses that don't drag. */
export function useGripKeys(
  props: Gripped,
  grip: Readonly<Ref<HTMLElement | null>>,
  { lift, step, drop, put, back }: GripMoves,
) {
  usePressesBeside(props, grip, { put, back });

  /** Lifts it, or puts it down where the person carries it. */
  function toggle() {
    if (props.carried) {
      drop();
    } else if (props.reason === undefined) {
      lift();
    }
  }

  /** Does what a key does, and says whether the grip takes the key. A key held down counts once. */
  function takes({ key, repeat }: KeyboardEvent): boolean {
    if (key === ' ' || key === 'Enter') {
      if (!repeat) {
        toggle();
      }
      return true;
    }
    if (!props.carried) {
      return false;
    }
    const by = STEPS[key];
    if (by !== undefined) {
      step(by);
    } else if (key === 'Escape') {
      back();
    }
    return by !== undefined || key === 'Escape';
  }

  function keyed(event: KeyboardEvent) {
    if (takes(event)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  /** Takes a press with no drag, which leaves the focus on the grip in every browser. */
  function pressed() {
    grip.value!.focus({ preventScroll: true });
    toggle();
  }

  function takeBack(why?: string) {
    if (props.carried) {
      back(why);
    }
  }
  watch(
    () => props.reason,
    (reason) => reason !== undefined && takeBack(reason),
  );
  onBeforeUnmount(() => takeBack());

  return {
    /** Takes a key pressed on the grip. */
    keyed,
    /** Takes a press on the grip that carried nothing. */
    pressed,
    /** Takes it back as the focus leaves the grip. */
    left: () => takeBack(),
  };
}
