/**
 * The icons' styles in a window of its own. An icon is an element whose picture is a rule, which
 * the icon module puts in the head of the page that draws it, as a `style` of its own. What a
 * window draws into another window's page has the element there and the rule here, so the icon
 * would show nothing.
 */

/** What the rule of an icon holds, and no other: the property with its picture. */
const PICTURE = '--svg:';

const isIconStyle = (node: Node): node is HTMLStyleElement =>
  node.nodeName === 'STYLE' && node.textContent!.includes(PICTURE);

/**
 * Keeps a copy of each icon's style in the head of `page`, those that come later too. This
 * window's own page has them already.
 *
 * @returns What stops it, and takes the copies away.
 */
export function followIconStyles(page: Document) {
  if (page === document) {
    return () => {
      // It made no copies to take away.
    };
  }
  const copies: Node[] = [];
  const copy = (nodes: Iterable<Node>) => {
    for (const style of [...nodes].filter(isIconStyle)) {
      copies.push(page.head.appendChild(page.importNode(style, true)));
    }
  };
  copy(document.head.childNodes);
  const later = new MutationObserver((changes) =>
    changes.forEach(({ addedNodes }) => copy(addedNodes)),
  );
  later.observe(document.head, { childList: true });
  return () => {
    later.disconnect();
    copies.forEach((each) => each.parentNode?.removeChild(each));
  };
}
