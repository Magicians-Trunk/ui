/**
 * A group's preview tab: a tab that shows an item until the next one takes its place, unless the
 * person or the app keeps it. Each is a pure function of the layout.
 */
import { activate, find, locate, must, unfoldAround } from './layout.ts';
import type { Group, Layout } from './layout.ts';
import { isPinned, pinnedFirst } from './layout-holder.ts';
import { poppedOf, windowOf } from './layout-popped.ts';

/** The group with `id`, which the caller knows is there. */
function groupAt(state: Layout, id: string): Group {
  const node = find(state, id)?.node;
  return must(node?.type === 'group' ? node : undefined, `group ${id}`);
}

/**
 * Opens `panel` as the preview of a group, and shows it. It takes the place of the group's preview,
 * or goes after the tab that shows, past any pinned tab. A panel that is open already only shows,
 * where it is.
 */
export function openPreview(state: Layout, groupId: string, panel: string): Layout {
  if (locate(state, panel)) {
    return activate(state, panel);
  }
  const next = structuredClone(state);
  const group = groupAt(next, groupId);
  if (group.preview === undefined) {
    const shows = group.active === null ? -1 : group.panels.indexOf(group.active);
    group.panels.splice(shows + 1, 0, panel);
  } else {
    group.panels.splice(group.panels.indexOf(group.preview), 1, panel);
  }
  group.panels = pinnedFirst(next, group.panels);
  group.active = panel;
  group.preview = panel;
  unfoldAround(next, groupId);
  return next;
}

/** Whether a tab is the preview of its group, or of its window of its own. */
export function isPreview(state: Layout, panel: string): boolean {
  const at = locate(state, panel);
  return at
    ? at.kind === 'group' && at.holder.preview === panel
    : poppedOf(state, panel)?.preview === true;
}

/**
 * Makes a tab that is open the preview of its group, or of its window of its own. The one that was
 * its preview before is kept. A pinned tab, and one in a drawer, is never a preview.
 */
export function previewTab(state: Layout, panel: string): Layout {
  const at = locate(state, panel);
  const popped = poppedOf(state, panel);
  if (isPinned(state, panel) || !(popped ?? at?.kind === 'group')) {
    return state;
  }
  const next = structuredClone(state);
  if (at?.kind === 'group') {
    groupAt(next, at.holder.id).preview = panel;
    return next;
  }
  for (const each of next.popped.filter((one) => windowOf(one) === windowOf(popped!))) {
    delete each.preview;
  }
  poppedOf(next, panel)!.preview = true;
  return next;
}

/** Keeps a preview as a normal tab, as a double click on it or a first edit does. */
export function keepTab(state: Layout, panel: string): Layout {
  if (!isPreview(state, panel)) {
    return state;
  }
  const next = structuredClone(state);
  const at = locate(next, panel);
  if (at?.kind === 'group') {
    delete at.holder.preview;
  } else {
    delete poppedOf(next, panel)!.preview;
  }
  return next;
}
