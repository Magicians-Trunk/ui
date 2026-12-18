/**
 * The person's focus across the node editor's two forms. The editor remembers the node that has
 * focus while focus is in it. When the forms swap, it fits the network as it comes back from the
 * list, and puts focus on the same node in the form shown now. After a group opens from the list,
 * it puts focus on the list's first node.
 */
import { watch } from 'vue';
import type { Ref } from 'vue';
import type { EditorForm } from './list-form.ts';

/** Whether the person's focus fell to the page, as it does when its element goes or hides. */
const focusFell = () => document.activeElement === document.body;

/**
 * Keeps the person's focus on one node as the editor's forms swap. `pane` holds both forms,
 * `shown` says which one shows, `formOf` gives a form's `data-editor-form`, and `fit` fits the
 * network. The editor gives `focusIn` and `focusOut` to the pane's own focus events.
 */
export function useFormFocus(
  pane: Readonly<Ref<HTMLElement | null>>,
  shown: Readonly<Ref<EditorForm | undefined>>,
  formOf: (form: EditorForm) => string | undefined,
  fit: () => void,
) {
  /** The choose buttons of the form shown, in the Tab order. */
  const chooseButtons = (form: EditorForm) =>
    Array.from(
      pane.value!.querySelectorAll<HTMLElement>(
        `[data-editor-form="${formOf(form)}"] [data-node] [data-choose]`,
      ),
    );

  /** Puts focus on the list's first node after a group opens from it, or on the path's end. */
  function focusInList() {
    if (focusFell()) {
      const [first] = chooseButtons('list');
      (first ?? pane.value!.querySelector<HTMLElement>('[data-list-path] [aria-current]'))!.focus();
    }
  }

  /** The node that has the person's focus, or had it last, while focus is in the editor. */
  let focusedNode: string | undefined;
  function focusIn() {
    focusedNode =
      document.activeElement?.closest('[data-node]')?.getAttribute('data-node') ?? undefined;
  }
  /**
   * Forgets the node when the person moves focus out of the editor, to another element or to the
   * page. The node stays while the window is out of focus, and when focus falls to the page because
   * the forms swapped and hid its element.
   */
  function focusOut({ target, relatedTarget }: FocusEvent) {
    const kept =
      relatedTarget instanceof Node
        ? pane.value!.contains(relatedTarget)
        : !document.hasFocus() || (target instanceof Element && !target.checkVisibility());
    if (!kept) {
      focusedNode = undefined;
    }
  }

  /**
   * Fits the network when it comes back from the list, and keeps the person's focus on the node it
   * was on, in the form shown now.
   */
  function swapped(now: EditorForm | undefined, before: EditorForm | undefined) {
    if (now === undefined || before === undefined) {
      return;
    }
    if (now === 'network') {
      fit();
    }
    const hidden = document.activeElement?.closest(`[data-editor-form="${formOf(before)}"]`);
    const there = chooseButtons(now).find(
      (button) => button.closest('[data-node]')!.getAttribute('data-node') === focusedNode,
    );
    if (there !== undefined && (focusFell() || hidden)) {
      there.focus();
    }
  }
  watch(shown, swapped);

  return {
    /** Remembers the node that takes the person's focus. */
    focusIn,
    /** Forgets the node when the person moves focus out of the editor. */
    focusOut,
    /** Puts focus on the list's first node after a group opens from it, or on the path's end. */
    focusInList,
  };
}
