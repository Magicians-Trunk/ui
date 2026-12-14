/**
 * What a tree's keys do, and the keys a tree takes when its app gives it no others, as WAI-ARIA's
 * Tree View pattern and GrimSpec's binder have them. An app whose person can change its keys, as
 * GrimSpec's Settings can, gives the tree its own `actionOf` instead.
 */

/** What a key does in a tree. */
export type TreeAction =
  | 'previous'
  | 'next'
  | 'first'
  | 'last'
  | 'scroll-top'
  | 'scroll-bottom'
  | 'extend-previous'
  | 'extend-next'
  | 'extend-first'
  | 'extend-last'
  | 'unfold'
  | 'fold'
  | 'unfold-all'
  | 'fold-all'
  | 'unfold-beside'
  | 'open';

/**
 * The keys a tree takes on every keyboard, by `KeyboardEvent.key` and the modifiers held with it, as
 * GrimSpec's binder has them by default. Shift with an arrow takes the selection on, or moves in a
 * single-choice tree. Option-Shift with it goes to the first or last row (L&L manual 6.3.2, Selecting
 * Items, Keyboard Navigation).
 */
const TREE_KEYS: ReadonlyMap<string, TreeAction> = new Map([
  ['ArrowUp', 'previous'],
  ['ArrowDown', 'next'],
  ['Shift+ArrowUp', 'extend-previous'],
  ['Shift+ArrowDown', 'extend-next'],
  ['Alt+Shift+ArrowUp', 'extend-first'],
  ['Alt+Shift+ArrowDown', 'extend-last'],
  ['ArrowRight', 'unfold'],
  ['ArrowLeft', 'fold'],
  [' ', 'open'],
  ['Enter', 'open'],
]);

/**
 * The keys a tree takes only on a Mac, as Scrivener's binder has them. Option with Up or Down goes to
 * the first or last row, and Home and End only scroll the tree, so the selection stays (L&L manual
 * 6.3.2, Selecting Items, Keyboard Navigation). Option with Right or Left folds or opens a row and
 * all it holds (L&L manual 6.3.5, Expanding and Collapsing the Tree). Off the Mac, Alt with Left and
 * Right stays Back and Forward (Frontend Standards, Desktop menus).
 */
const MAC_KEYS: ReadonlyMap<string, TreeAction> = new Map([
  ['Alt+ArrowUp', 'first'],
  ['Alt+ArrowDown', 'last'],
  ['Home', 'scroll-top'],
  ['End', 'scroll-bottom'],
  ['Alt+ArrowRight', 'unfold-all'],
  ['Alt+ArrowLeft', 'fold-all'],
]);

/**
 * The keys a tree takes only off the Mac, as WAI-ARIA's Tree View has them: Home and End go to the
 * first and last row, and * opens every folder beside the row.
 */
const PC_KEYS: ReadonlyMap<string, TreeAction> = new Map([
  ['Home', 'first'],
  ['End', 'last'],
  ['*', 'unfold-beside'],
]);

/** Whether the page is on a Mac, by what the browser says of the system. */
function onMac() {
  return globalThis.navigator.platform.startsWith('Mac');
}

/**
 * What a key does in a tree that has no keys of its own. A key held with Command or Control does
 * nothing here, so the browser's and the system's own keys still work. Shift is part of *, which is
 * Shift-8 on many keyboards.
 */
export function treeActionOf({
  key,
  shiftKey,
  metaKey,
  ctrlKey,
  altKey,
}: KeyboardEvent): TreeAction | undefined {
  if (metaKey || ctrlKey) {
    return undefined;
  }
  const shifted = shiftKey && key !== '*';
  const chord = `${altKey ? 'Alt+' : ''}${shifted ? 'Shift+' : ''}${key}`;
  return TREE_KEYS.get(chord) ?? (onMac() ? MAC_KEYS : PC_KEYS).get(chord);
}
