import { ICON_DISABLED_LOOK } from '../theme/disabled-look.ts';

/** The box and the focus ring of a control in the look of a toolbar's, with words or an icon. */
export const TOOL_BOX =
  'block rounded p-1 outline-primary focus-visible:outline-2 focus-visible:outline-offset-2';

/** The box that MagiciansToolButton and MagiciansToolToggle share, which keeps its size. */
export const TOOL_SHAPE = `${TOOL_BOX} shrink-0`;

/** The box of a toggle that shows its name, after its icon or alone, which gives way in a narrow bar. */
export const TOOL_NAMED =
  'flex min-w-0 items-center gap-1 rounded px-1.5 py-1 outline-primary focus-visible:outline-2 focus-visible:outline-offset-2';

/** Their icon, smaller than the symbol of a tab, which MagiciansPanelTabs draws at 1rem. */
export const TOOL_ICON = 'block size-3.5';

/**
 * The look of a toggle while it is on: the primary colour fills it, also while the person can't use
 * it. MagiciansToolToggle draws it, and so does a toggle that code draws with no component.
 */
export const TOGGLE_ON =
  'bg-primary text-inverted not-aria-disabled:hover:bg-primary/75 aria-disabled:cursor-not-allowed aria-disabled:[--disabled-opacity:1]';

/** The look of a toggle while it is off: muted, with a fill under the pointer. */
export const TOGGLE_OFF = `text-muted not-aria-disabled:hover:bg-accented ${ICON_DISABLED_LOOK}`;

/** How wide and high each of them is, in rem: its icon, and the padding round it. */
export const TOOL_SIZE = 1.375;

/** The gap between two of them in a bar whose tools go into a More menu, in rem (`gap-1`). */
export const TOOL_GAP = 0.25;

/** The least width of a menu button of a bar (`MagiciansToolMenu`), in rem: the start of its value shows. */
export const TOOL_MENU_LEAST = 3.5;

/** The 1px line that sets a bar's icon controls apart from its text controls. */
export const TOOL_SEPARATOR = 'h-4 w-px shrink-0 bg-accented';
