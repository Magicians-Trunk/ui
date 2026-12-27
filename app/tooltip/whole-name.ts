import { isElement } from '../windowing/follow-press.ts';

/** What starts or ends a run of text with a space of its own. */
const SPACE_FIRST = /^\s/u;
const SPACE_LAST = /\s$/u;

/** Whether the page draws a gap between two parts that meet, with a margin on either. */
function drawnApart(before: Element, after: Element) {
  const end = Number.parseFloat(getComputedStyle(before).marginInlineEnd);
  const start = Number.parseFloat(getComputedStyle(after).marginInlineStart);
  return end > 0 || start > 0;
}

/** What a node of a name reads as: a part's text or a run of text, and a comment as nothing. */
function textOf(node: ChildNode) {
  return node.nodeType === Node.COMMENT_NODE ? '' : node.textContent!;
}

/**
 * The whole of a name as it reads. A name in parts that sit side by side, such as a search result's
 * path, title and text, can keep them apart by their margins, not by a space. A space goes where
 * the page draws that gap, unless a space is already there. Parts that meet with no gap, such as
 * the highlights in a word, read as one word. A comment the page left in place of a part reads as
 * nothing.
 */
export function wholeName(box: HTMLElement) {
  let name = '';
  let before: Element | undefined;
  for (const node of box.childNodes) {
    const part = isElement(node) ? node : undefined;
    const text = textOf(node);
    if (text !== '') {
      const gap =
        before !== undefined &&
        part !== undefined &&
        drawnApart(before, part) &&
        !SPACE_LAST.test(name) &&
        !SPACE_FIRST.test(text);
      name += gap ? ` ${text}` : text;
      before = part;
    }
  }
  return name.trim();
}
