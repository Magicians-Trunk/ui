import { metrics } from './sizes.ts';

/** Which side of another tab a moved one goes. */
export type TabSide = 'before' | 'after';

/**
 * How wide a pinned tab is: `normal` as any other tab, `shrink` with a part of its name, or
 * `compact` with its symbol or its first letter alone.
 */
export type PinnedSize = 'normal' | 'shrink' | 'compact';

/** How a tab bar shows its pinned tabs. With nothing said, as other tabs, in the one row. */
export interface PinnedLook {
  size?: PinnedSize;
  /** Whether they have a row of their own over the other tabs, while the bar has both. */
  ownRow?: boolean;
}

/** The width of a pinned tab, in rem, where its size is not that of any other tab. */
export const pinnedWidth = (size: PinnedSize = 'normal'): number | undefined =>
  ({ normal: undefined, shrink: metrics.shrunkTab, compact: metrics.compactTab })[size];

/** How many rows a bar of `count` tabs has, `pins` of them pinned. */
export const rowsOf = (count: number, pins: number, { ownRow }: PinnedLook = {}): 1 | 2 =>
  ownRow && pins > 0 && pins < count ? 2 : 1;

/** A tab on a place's tab strip (`MagiciansPanelTabs`). */
export interface PanelTab {
  /** The panel the tab shows. */
  id: string;
  /** Its name. */
  title: string;
  /** Its accessible name, where that says more than its name, such as where a tied list opens. */
  name?: string;
  /**
   * Whether its name only stands in for a title the thing it shows does not have, such as a
   * document's first line. The name shows in grey italic, and a screen reader hears "No title."
   */
  untitled?: boolean;
  /**
   * Whether it is a preview, which the next preview in its group takes the place of. The name shows
   * in italics after an eye, and a screen reader hears "Preview." A group has one at most.
   */
  preview?: boolean;
  /**
   * Whether the person pinned it. It stands before the tabs that are not pinned, with a pin in place
   * of its close button, and a screen reader hears "Pinned."
   */
  pinned?: boolean;
  /** Where the tab goes in the strip, when the frame has worked it out. */
  place?: Record<string, string>;
  /** Whether its page still loads, which shows a skeleton for its name. */
  loading?: boolean;
  /** A mark before the name, and what it means. One of an `error` has the error colour. */
  icon?: { name: string; label: string; error?: boolean };
  /**
   * The icon before its name. It stands for the tab while the strip has no room for every name in
   * full. Its name is then its accessible name and starts its tooltip.
   */
  symbol?: string;
  /** Whether the tab has a close button. */
  closable?: boolean;
  /**
   * Why the strip can't show the tab now, when it can't: it keeps its place, and its tooltip says
   * why.
   */
  refused?: string;
  /** Why the tab can't close, when it can't. */
  closeRefused?: string;
  /** The ids of the tab and of the panel it shows, for a page that holds both. */
  tabId?: string;
  panelId?: string;
  /** What its tooltip says, when not its name, and whether that always shows, as a fact. */
  says?: string;
  always?: boolean;
}

/** The words of the button that lists the tabs of a bar whose tabs do not fit. */
export interface TabsListWords {
  /** Its accessible name. */
  label: string;
  /** What a click does, as its tooltip. */
  says: string;
}

/**
 * The least width of a tab in a bar of `tabs`, in rem, before the bar scrolls: narrow where every
 * tab has a symbol to show in place of its name, and else wide enough for a name. A frame that
 * places its tabs itself gives this to its layout, as `leastTab` of `Fit`.
 */
export const leastTabOf = (tabs: readonly Pick<PanelTab, 'symbol'>[]): number =>
  tabs.every(({ symbol }) => symbol) ? metrics.minTab : metrics.minNamedTab;

/** A tab of a folded group, as its strip shows it. */
export interface StripTab extends Pick<PanelTab, 'id' | 'title' | 'says' | 'name'> {}
