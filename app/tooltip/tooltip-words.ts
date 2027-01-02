/** What a tooltip says: its control's `title`, after the whole of each name that is cut off to fit. */
import type { Tooltip } from './place.ts';
import { wholeName } from './whole-name.ts';

/** What cuts its text off with an ellipsis where it runs out of room. */
const CUT = '.truncate';

/** The mark of a control whose `title` is its name, which shows only while the name is cut off. */
const NAME_ALONE = '[data-tooltip=name]';

/** Whether a control shows its name as its tooltip, and nothing else. */
export const isNameAlone = ({ told }: Pick<Tooltip, 'told'>) => told.matches(NAME_ALONE);

/** The row of a tree that an element is in. A row holds the rows under it. */
const treeRowOf = (at: Element) => at.closest('[role=treeitem]');

/**
 * The names cut off to fit in a control or in what shows its tooltip, each whole. The names of the
 * rows under a row of a tree are theirs, not its.
 */
export function cutIn({ told, anchor }: Tooltip) {
  const boxes = new Set(
    [told, anchor].flatMap((at) =>
      at.matches(CUT) ? [at] : [...at.querySelectorAll<HTMLElement>(CUT)],
    ),
  );
  return [...boxes]
    .filter((box) => box.scrollWidth > box.clientWidth && treeRowOf(box) === treeRowOf(told))
    .map(wholeName)
    .filter((name) => name !== '');
}

/** What already ends a sentence, so that a name that ends in it takes no period of its own. */
const ENDED = /[.?!…]$/u;

/** A name as the sentence that starts a tooltip. */
const sentenceOf = (name: string) => (ENDED.test(name) ? name : `${name}.`);

/** Whether what a control says starts with a name, as a line or a sentence of its own. */
const startsWith = (said: string, name: string) =>
  [`${name}\n`, `${sentenceOf(name)}\n`, `${sentenceOf(name)} `].some((start) =>
    `${said}\n`.startsWith(start),
  );

/** Whether what a control says is its name after one word, such as "Shows Inspector". */
export const saysOnlyName = (said: string, name: string) =>
  said.slice(said.indexOf(' ') + 1) === name && said !== name;

/**
 * What a control's tooltip shows before its `title`: the whole of each name cut off to fit, unless
 * the `title` starts with it, or says nothing more than it.
 */
const leadOf = (found: Tooltip, said: string) =>
  cutIn(found)
    .filter((name) => !startsWith(said, name) && !saysOnlyName(said, name))
    .map((name) => `${sentenceOf(name)} `)
    .join('');

/** What a control's tooltip says: its `title`, as `text`, and what shows before it, as `lead`. */
export const saidOf = (found: Tooltip, said: string) => ({
  lead: isNameAlone(found) ? '' : leadOf(found, said),
  text: said,
});
