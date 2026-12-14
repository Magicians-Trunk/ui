/** Which side of another tab a moved one goes. */
export type TabSide = 'before' | 'after';

/** A tab on a place's tab strip (`MagiciansPanelTabs`). */
export interface PanelTab {
  /** The panel the tab shows. */
  id: string;
  /** Its name. */
  title: string;
  /**
   * Whether its name only stands in for a title the thing it shows does not have, such as a
   * document's first line. The name shows in grey italic, and a screen reader hears "No title."
   */
  untitled?: boolean;
  /** Where the tab goes in the strip, when the frame has worked it out. */
  place?: Record<string, string>;
  /** Whether its page still loads, which shows a skeleton for its name. */
  loading?: boolean;
  /** A mark before the name, and what it means. */
  icon?: { name: string; label: string };
  /**
   * The icon that stands for it while the strip has no room for every name in full, if each of its
   * tabs has one. Its name is then its accessible name and starts its tooltip.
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
