/** The rem that a page draws its sizes at, which follows the person's text size and zoom. */

/** A rem, in pixels, as a page that shows in a window draws it now. */
export const remIn = (page: Document) =>
  Number.parseFloat(page.defaultView!.getComputedStyle(page.documentElement).fontSize);
