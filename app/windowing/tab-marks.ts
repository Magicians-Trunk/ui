import type { PanelTab } from './panel-tabs.ts';

/** What a screen reader hears of a tab whose name stands in for a title. */
const NO_TITLE = 'No title.';
/** What a screen reader hears of a preview tab. */
const PREVIEW = 'Preview.';
/** What a screen reader hears of a pinned tab. */
const PINNED = 'Pinned.';

/**
 * What a screen reader hears of a tab besides its name, on the tab and in the list of tabs: that
 * the name stands in for a title, that it is a preview or pinned, how many tabs are chosen with it,
 * then what `last` says.
 */
export function heardOf(
  { untitled, preview, pinned }: PanelTab,
  last: string | undefined,
  together = 0,
): string | undefined {
  const told = [
    untitled ? NO_TITLE : undefined,
    preview ? PREVIEW : undefined,
    pinned ? PINNED : undefined,
    together > 0 ? `One of ${together} chosen tabs.` : undefined,
    last,
  ].filter((said) => said !== undefined);
  return told.length === 0 ? undefined : told.join(' ');
}

/** How a tab's name shows, on the tab and in the list of tabs. */
export const nameLook = ({ untitled, preview }: PanelTab) =>
  untitled ? 'text-muted italic' : preview ? 'italic' : '';

/** The icon before the name of a preview tab. */
export const PREVIEW_ICON = 'i-lucide-eye';

/** The pin of a pinned tab. */
export const PIN_ICON = 'i-lucide-pin';

/** What stands for a tab with no symbol where its name has no room: the first letter of the name. */
export const letterOf = (title: string) => (/^\s*(\S)/u.exec(title)?.[1] ?? '').toUpperCase();

/** The bar on the chosen tab of the group with the focus, and on the tab of the active document. */
export const ACTIVE_BAR = 'shadow-[inset_0_2px_0_var(--ui-primary)]';
/** The bar on the chosen tab of any other group of documents. */
export const MUTED_BAR = 'shadow-[inset_0_2px_0_var(--ui-border-accented)]';
