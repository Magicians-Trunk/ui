/**
 * The box of a colour well, in the theme, with the ring of its focus. Its padding is less than a
 * field's, which would leave a line of the colour. A field with no look of its own turns its outline
 * off, and `outline-solid` turns it on again.
 */
export const WELL_LOOK =
  'h-6 w-8 rounded-sm border border-accented p-0.5 outline-primary not-aria-disabled:cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2';

/** The grey of a well with no colour, which no colour well can hold. */
export const WELL_GREY = '[&::-webkit-color-swatch]:bg-(--ui-border-accented)!';
