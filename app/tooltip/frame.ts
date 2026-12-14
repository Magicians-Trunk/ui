/**
 * The one tooltip's frame, which the shared theme gives every tooltip: the menus' edge, and a lift
 * off the page, so its text stands clear of what is behind it. The box has no padding of its own.
 * Its text carries the padding, so the box grows with the text size.
 */
export const TOOLTIP_FRAME =
  'rounded-[0.3em] bg-default text-highlighted shadow-lg ring ring-default';

/** The padding and the line height of the one tooltip's text, in its own size. */
export const TOOLTIP_TEXT = 'px-[0.75em] py-[0.3em] leading-[1.4]';
