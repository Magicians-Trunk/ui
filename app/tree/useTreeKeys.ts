import type { Ref } from 'vue';
import type { Row, TreeItem } from './rows.ts';
import { treeActionOf } from './tree-keys.ts';
import type { TreeAction } from './tree-keys.ts';
import { charactersOf, typeAhead, typedMatch } from './type-ahead.ts';

/** What the keys do to the tree, which the app carries out. */
export interface TreeKeyParts<T extends TreeItem<T>> {
  /** Every row showing, top to bottom. */
  rows: Readonly<Ref<Row<T>[]>>;
  /**
   * The place, among the rows, of the row a key was pressed on. Leave it out where the row with the
   * focus takes the keys, and each row's element has `data-item` with its item's id.
   */
  rowAt?: (event: KeyboardEvent) => number;
  /** The name a row goes by, which typed letters look for. */
  nameOf: (item: T) => string;
  /** Whether a row shows what it holds. */
  open: (row: Row<T>) => boolean;
  /** Folds a row that is open, and opens one that is folded. */
  toggle: (row: Row<T>) => void;
  /** Unfolds or folds an item and every item in it, however deep. */
  foldAll: (row: Row<T>, unfold: boolean) => void;
  /** Puts the keys on a row, if there is one. */
  moveTo: (row: Row<T> | undefined) => void;
  /**
   * Takes the selection on to a row, or back, from where it started. A tree with one choice at a
   * time leaves it out, and its keys move there instead.
   */
  extendTo?: (row: Row<T> | undefined) => void;
  /** Opens a row's item. The key says which one did, where the app tells Space from Enter. */
  chose: (row: Row<T>, event: KeyboardEvent) => void;
  /** What a key does here. Leave it out for the keys a tree takes by default. */
  actionOf?: (event: KeyboardEvent) => TreeAction | undefined;
}

/** The place, among the rows, of the row with the focus, by the `data-item` of its element. */
function focusedPlace<T extends TreeItem<T>>(rows: Row<T>[]) {
  const row = document.activeElement!.querySelector<HTMLElement>(':scope > [data-item]')!;
  return rows.findIndex(({ item }) => item.id === row.dataset.item);
}

/** Where a scroll takes the view: to its very top or its very bottom. */
type ScrollEnd = 'top' | 'bottom';

/**
 * The element that scrolls a tree up and down: the nearest one around it, itself too, whose
 * overflow scrolls, or else the page.
 */
function scrollerOf(tree: Element) {
  for (let at: Element | null = tree; at; at = at.parentElement) {
    if (['auto', 'scroll'].includes(getComputedStyle(at).overflowY)) {
      return at;
    }
  }
  return document.scrollingElement!;
}

/**
 * Scrolls the view of the tree that took a key to its very top or bottom, padding and all, as
 * Scrivener's Home and End scroll the binder, and leaves the keys and the selection where they are.
 * A key that no element took scrolls nothing.
 */
function scrollTo({ currentTarget }: KeyboardEvent, end: ScrollEnd) {
  if (!(currentTarget instanceof Element)) {
    return;
  }
  const scroller = scrollerOf(currentTarget);
  scroller.scrollTo({ top: end === 'top' ? 0 : scroller.scrollHeight });
}

/** Opens every row beside a row, itself too, that holds something and is folded. */
function unfoldBeside<T extends TreeItem<T>>(
  here: Row<T>,
  { rows, open, toggle }: Pick<TreeKeyParts<T>, 'rows' | 'open' | 'toggle'>,
) {
  const beside = rows.value.filter(({ parent }) => parent === here.parent);
  for (const row of beside.filter((each) => each.item.children.length > 0 && !open(each))) {
    toggle(row);
  }
}

/** What the keys of a tree give it. */
export interface TreeKeys {
  /** Takes a key pressed on a row, and says whether the tree took it. */
  pressed: (event: KeyboardEvent) => boolean;
}

/**
 * The keys of a tree, as GrimSpec's binder, Help's Pages and a docs site's Pages all take them. A
 * letter typed on a row goes to the next row whose name starts with what the person typed. The
 * other keys move through the tree, scroll it, fold it and open, as `actionOf` says. The app carries
 * each move out, so it decides what follows the keys: GrimSpec's choice, or only a docs site's focus.
 * A scroll moves nothing, so the tree carries it out itself: it scrolls the element around it that
 * scrolls, to its very top or bottom.
 */
export function useTreeKeys<T extends TreeItem<T>>(parts: TreeKeyParts<T>): TreeKeys {
  const { rows, nameOf, open, toggle, foldAll, moveTo, chose } = parts;
  const {
    rowAt = () => focusedPlace(rows.value),
    extendTo = moveTo,
    actionOf = treeActionOf,
  } = parts;
  const typed = typeAhead();

  /**
   * A letter typed on a row goes to the next row showing whose name starts with what the person
   * typed. Keys held with Command, Control or Option are left to the rest, and so is a space,
   * unless a search is under way.
   */
  function typedTo(event: KeyboardEvent, at: number) {
    const { key, metaKey, ctrlKey, altKey } = event;
    if (charactersOf(key).length !== 1 || metaKey || ctrlKey || altKey) {
      return false;
    }
    if (key === ' ' && !typed.going()) {
      return false;
    }
    event.preventDefault();
    const names = rows.value.map(({ item }) => nameOf(item));
    const match = typedMatch(names, typed.add(key), at);
    if (match !== undefined && match !== at) {
      moveTo(rows.value[match]);
    }
    return true;
  }

  /** What each action does on the row at a place, for a key pressed there. */
  function actionsAt(event: KeyboardEvent, at: number): Record<TreeAction, () => void> {
    const here = rows.value[at]!;
    const holds = here.item.children.length > 0;
    return {
      previous: () => moveTo(rows.value[at - 1]),
      next: () => moveTo(rows.value[at + 1]),
      first: () => moveTo(rows.value[0]),
      last: () => moveTo(rows.value.at(-1)),
      'scroll-top': () => scrollTo(event, 'top'),
      'scroll-bottom': () => scrollTo(event, 'bottom'),
      'extend-previous': () => extendTo(rows.value[at - 1]),
      'extend-next': () => extendTo(rows.value[at + 1]),
      'extend-first': () => extendTo(rows.value[0]),
      'extend-last': () => extendTo(rows.value.at(-1)),
      unfold() {
        if (holds && !open(here)) {
          toggle(here);
        } else if (holds) {
          moveTo(rows.value[at + 1]);
        }
      },
      fold() {
        if (holds && open(here)) {
          toggle(here);
        } else {
          moveTo(here.parent);
        }
      },
      'unfold-all': () => foldAll(here, true),
      'fold-all': () => foldAll(here, false),
      'unfold-beside': () => unfoldBeside(here, parts),
      open: () => chose(here, event),
    };
  }

  /**
   * A key pressed on a row. Whether the tree took it: a key it leaves goes on to the app. While a
   * search is under way, a character adds to it. Otherwise a key with an action, as * has, does
   * that, and any other character starts a search.
   */
  function pressed(event: KeyboardEvent) {
    const at = rowAt(event);
    if (typed.going() && typedTo(event, at)) {
      return true;
    }
    const action = actionOf(event);
    if (action === undefined) {
      return typedTo(event, at);
    }
    event.preventDefault();
    actionsAt(event, at)[action]();
    return true;
  }

  return { pressed };
}
