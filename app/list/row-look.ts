import { TOGGLE_ON } from '../toolbar/tool-look.ts';

/** A row of a list, over Nuxt UI's button. Its focus ring is inside its edge. */
export const ROW_LOOK = 'min-w-0 justify-start text-start focus-visible:-outline-offset-2';

/**
 * The look of a row that is on, over `ROW_LOOK`, also while the person can't choose it. Its focus
 * ring takes the colour of its text, and some of the fill shows on both sides of it.
 */
export const ROW_ON = `${TOGGLE_ON} outline-(--ui-text-inverted) focus-visible:-outline-offset-4 aria-disabled:bg-primary aria-disabled:opacity-100`;
