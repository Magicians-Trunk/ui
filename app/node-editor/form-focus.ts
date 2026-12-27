/**
 * The person's focus across the node editor's two forms. The editor remembers the node that has
 * focus while focus is in it. When the forms swap, it fits the network as it comes back from the
 * list, and puts focus on the same node in the form shown now. After a group opens from the list,
 * it puts focus on the list's first node. After the person removes a node, it puts focus on the
 * one after it, or else on the one before it.
 */
import { watch } from 'vue';
import type { Ref } from 'vue';
import { isElement } from '../windowing/follow-press.ts';
import type { EditorForm } from './list-form.ts';

/** The nodes nearest to one that went, from the one after it on, and then back from it. */
function beside(ids: string[], gone: string): string[] {
  const at = ids.indexOf(gone);
  return [...ids.slice(at + 1), ...ids.slice(0, at).toReversed()];
}

/** Whether the person's focus fell to the page, as it does when its element goes or hides. */
const focusFell = ({ activeElement, body }: Document) => activeElement === body;

/** The page that shows the editor, in whichever window of the app's that is. */
const pageOf = (pane: Readonly<Ref<HTMLElement | null>>) => pane.value!.ownerDocument;

/**
 * Keeps the person's focus on the node that had it, as the boxes of stages swap between their forms
 * and their titles, and what had it goes out of sight.
 */
function keepOnNode(pane: HTMLElement, focusedNode: string | undefined) {
  const page = pane.ownerDocument;
  if (focusFell(page) || !page.activeElement!.checkVisibility({ visibilityProperty: true })) {
    Array.from(pane.querySelectorAll('[data-network] [data-node]'))
      .find((node) => node.getAttribute('data-node') === focusedNode)
      ?.querySelector<HTMLElement>('[data-choose]')
      ?.focus({ preventScroll: true });
  }
}

/**
 * Puts the person's focus beside a node that they removed. The function that it gives back takes
 * the node as they ask for it to go, and nothing once their focus goes elsewhere.
 */
function useFocusBeside(pane: Readonly<Ref<HTMLElement | null>>, drawn: () => string[]) {
  /** The node that the person asked to remove, until the focus goes elsewhere. */
  let removed: string | undefined;
  /** Puts focus beside the node that the person removed, once it is gone and its focus with it. */
  function wentOn(now: string[], before: string[]) {
    if (removed === undefined || now.includes(removed) || !focusFell(pageOf(pane))) {
      return;
    }
    const buttons = new Map(
      Array.from(pane.value!.querySelectorAll<HTMLElement>('[data-choose]'))
        .filter((button) => button.checkVisibility())
        .map((button) => [button.closest('[data-node]')!.getAttribute('data-node')!, button]),
    );
    const next = beside(before, removed).find((id) => now.includes(id) && buttons.has(id));
    buttons.get(next ?? '')?.focus({ preventScroll: true });
  }
  watch(drawn, wentOn, { flush: 'post' });
  return (node: string | undefined) => {
    removed = node;
  };
}

/**
 * Keeps the person's focus on one node as the editor's forms swap. `pane` holds both forms,
 * `shown` says which one shows, `formOf` gives a form's `data-editor-form`, and `fit` fits the
 * network. `drawn` gives the ids of the nodes drawn, in order. `far` says whether the boxes of a network of stages show only their titles. The editor gives `focusIn` and `focusOut` to the pane's own focus events.
 */
export function useFormFocus(
  pane: Readonly<Ref<HTMLElement | null>>,
  shown: Readonly<Ref<EditorForm | undefined>>,
  formOf: (form: EditorForm) => string | undefined,
  fit: () => void,
  far: Readonly<Ref<boolean>>,
  drawn: () => string[],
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
    if (focusFell(pageOf(pane))) {
      const [first] = chooseButtons('list');
      (first ?? pane.value!.querySelector<HTMLElement>('[data-list-path] [aria-current]'))!.focus();
    }
  }

  const removes = useFocusBeside(pane, drawn);

  /** The node that has the person's focus, or had it last, while focus is in the editor. */
  let focusedNode: string | undefined;
  function focusIn() {
    removes(undefined);
    focusedNode =
      pageOf(pane).activeElement?.closest('[data-node]')?.getAttribute('data-node') ?? undefined;
  }
  /**
   * Forgets the node when the person moves focus out of the editor, to another element or to the
   * page. The node stays while the window is out of focus, and when focus falls to the page because
   * the forms swapped and hid its element.
   */
  function focusOut({ target, relatedTarget }: FocusEvent) {
    const kept = isElement(relatedTarget)
      ? pane.value!.contains(relatedTarget)
      : !pageOf(pane).hasFocus() || (isElement(target) && !target.checkVisibility());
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
    const page = pageOf(pane);
    const hidden = page.activeElement?.closest(`[data-editor-form="${formOf(before)}"]`);
    const there = chooseButtons(now).find(
      (button) => button.closest('[data-node]')!.getAttribute('data-node') === focusedNode,
    );
    if (there !== undefined && (focusFell(page) || hidden)) {
      there.focus();
    }
  }
  watch(shown, swapped);

  watch(far, () => keepOnNode(pane.value!, focusedNode), { flush: 'post' });

  return {
    /** Remembers the node that takes the person's focus. */
    focusIn,
    /** Remembers the node that the person asks to remove, for the focus to go on beside it. */
    removes,
    /** Forgets the node when the person moves focus out of the editor. */
    focusOut,
    /** Puts focus on the list's first node after a group opens from it, or on the path's end. */
    focusInList,
  };
}
