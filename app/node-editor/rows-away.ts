/**
 * When the rows of a form in a box leave the page: while the box is out of the view or zoomed out.
 * They stay while the focus is in the form, while the app has not answered a value, or while the page
 * asks to see one of them.
 */
import { computed, inject, nextTick, shallowRef, watch } from 'vue';
import type { Ref } from 'vue';
import { isElement } from '../windowing/follow-press.ts';
import { useOnPage } from '../windowing/on-page.ts';
import { formContextKey } from './editor-context.ts';
import type { NodeSettings } from './types.ts';

/**
 * The form of a box that an element is in, or null. The open list of a select draws outside its
 * form, and counts as in it.
 */
export function formAround(element: Element): Element | null {
  const list = element.closest('[role=listbox]');
  const from =
    list === null ? element : list.ownerDocument.querySelector(`[aria-controls="${list.id}"]`);
  return from?.closest('[data-node-settings]') ?? null;
}

/** What the page takes the focus from by itself: a control that is off now, or that takes no press. */
const TAKES_NONE = ':disabled, [inert], [inert] *';

/** Follows the form that `root` marks with `data-node-settings`, in the box that `node` names. */
export function useRowsAway(
  root: Readonly<Ref<HTMLElement | null>>,
  node: () => string,
  settings: () => NodeSettings,
) {
  const editor = inject(formContextKey)!;
  /** Whether the focus is in the form, or in the open list of one of its selects. */
  const focused = shallowRef(false);
  const isIn = (target: EventTarget | null) =>
    isElement(target) && formAround(target) === root.value;

  // A press opens a list with no focus in the form first, so the whole page is heard.
  const took = ({ target }: FocusEvent) => (focused.value = isIn(target));
  useOnPage(root, (page) => {
    /** Whether the press under way began in the form. */
    let isPressed = false;
    /** A press away from the form leaves it, also where the form's field lost the focus before. */
    function pressed({ target }: PointerEvent) {
      isPressed = isIn(target);
      if (!isPressed && !isIn(page.activeElement)) {
        focused.value = false;
      }
    }
    const released = () => (isPressed = false);
    /**
     * Hears the focus leave for nothing, and not as the window loses it. The person stays in the form
     * where they press an empty place in it, and where the app draws the field anew or turns it off.
     */
    async function lost({ target, relatedTarget }: FocusEvent) {
      if (relatedTarget !== null || !isElement(target) || !isIn(target) || !page.hasFocus()) {
        return;
      }
      const stays = isPressed;
      await nextTick();
      const isTaken = !target.isConnected || target.matches(TAKES_NONE);
      if (!stays && !isTaken && !isIn(page.activeElement)) {
        focused.value = false;
      }
    }
    page.addEventListener('focusin', took, true);
    page.addEventListener('focusout', lost, true);
    page.addEventListener('pointerdown', pressed, true);
    page.addEventListener('pointerup', released, true);
    page.addEventListener('pointercancel', released, true);
    return () => {
      page.removeEventListener('focusin', took, true);
      page.removeEventListener('focusout', lost, true);
      page.removeEventListener('pointerdown', pressed, true);
      page.removeEventListener('pointerup', released, true);
      page.removeEventListener('pointercancel', released, true);
    };
  });

  /** Whether the person changed a value that the app has not answered with new settings. */
  const waits = shallowRef(false);
  watch(settings, () => (waits.value = false));

  /** Whether the page asks to see one of the rows, which has to be drawn to take the focus. */
  const isAsked = () => editor.asked.value?.node === node();

  return {
    /** Whether the focus is in the form, or in the open list of one of its selects. */
    focused,
    /** Whether the rows leave the page. */
    away: computed(
      () => !focused.value && !waits.value && !isAsked() && (editor.far || !editor.inView(node())),
    ),
    /** Asks the app for another value, of a row of a list node where `row` names one. */
    change(name: string, value: unknown, row?: string) {
      waits.value = true;
      editor.set({ node: node(), row, name, value });
    },
  };
}
