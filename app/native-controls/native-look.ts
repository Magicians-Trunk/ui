/**
 * How the app draws the system's own controls in the theme. A select keeps the system's list
 * under a box and an arrow like those of Nuxt UI's select. A number field keeps the system's arrows,
 * with an edge and a fill from the tokens. A tick box and a
 * radio are the system's, with a fill in the primary colour. Each rings its focus in the primary
 * colour. While the person cannot use it, and it has the `aria-disabled` mark, it takes the app's
 * disabled look.
 */
import { DISABLED_LOOK } from '../theme/disabled-look.ts';

/** The box of a select or a number field that the system draws, in the theme. */
export const SELECT_LOOK = `rounded-md border border-accented bg-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${DISABLED_LOOK}`;

/** The text of a select: of a usual value, and of one that follows from elsewhere. */
export const SELECT_TEXT = { usual: 'text-highlighted', dimmed: 'italic text-muted' };

/** A select's or a number field's room and text, by size. */
export const SELECT_SIZES = { xs: 'px-2 py-1 text-xs', md: 'px-2.5 py-1.5 text-sm' };

/** The room that a select keeps for its arrow, by size. */
export const SELECT_ROOM = { xs: 'pe-6', md: 'pe-9' };

/** A select's arrow, by size: as large as the one of Nuxt UI's select. */
export const SELECT_ARROW = { xs: 'end-1.5 size-4', md: 'end-2.5 size-5' };

/** A tick box or a radio, which is always in its label. */
export const TICK_LOOK =
  'shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/** The label around a tick box or a radio, which takes the disabled look for both. */
export const TICK_LABEL_LOOK =
  'flex items-center gap-2 text-default has-[[aria-disabled=true]]:cursor-not-allowed has-[[aria-disabled=true]]:opacity-75';

/** A label's text, by size. */
export const TICK_SIZES = { row: 'text-xs', xs: 'text-xs', md: 'text-sm' };

/** A tick box or a radio, by size. `row` fits a row of a list as high as its text. */
export const TICK_BOXES = { row: 'size-3', xs: 'size-4', md: 'size-4' };
