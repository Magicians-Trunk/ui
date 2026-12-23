import type { GroupRects, Rects, TabRect } from './layout-rects.ts';
import { paneId } from './split-window.ts';
import { tabCell } from './tab-cell.ts';

/** A tab where the page draws it now, or where the layout puts it while the page draws none. */
function drawn(pane: HTMLElement | null, tab: TabRect): TabRect {
  const cell = pane ? tabCell(pane, tab.panel)?.getBoundingClientRect() : undefined;
  return cell && cell.width > 0 ? { ...tab, rect: { ...tab.rect, x: cell.x, w: cell.width } } : tab;
}

/** A group with its tabs where its bar draws them now. */
function drawnGroup(group: GroupRects): GroupRects {
  const pane = document.getElementById(paneId(group.id));
  return { ...group, tabs: group.tabs.map((tab) => drawn(pane, tab)) };
}

/**
 * The rects of a window, with each group's tabs where its bar draws them: at the width that the
 * bar's own buttons leave them, and as far along as the bar is scrolled. A drop among them then goes
 * where the person sees it go.
 */
export const drawnTabs = (rects: Rects): Rects => ({
  ...rects,
  groups: rects.groups.map(drawnGroup),
});
