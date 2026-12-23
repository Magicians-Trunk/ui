/**
 * A group's preview tab: a tab that shows an item until the next one takes its place, unless the
 * person or the app keeps it. Each is a pure function of the layout.
 */
import { activate, find, locate, must, unfoldAround } from './layout.ts';
import type { Group, Layout } from './layout.ts';

/** The group with `id`, which the caller knows is there. */
function groupAt(state: Layout, id: string): Group {
  const node = find(state, id)?.node;
  return must(node?.type === 'group' ? node : undefined, `group ${id}`);
}

/**
 * Opens `panel` as the preview of a group, and shows it. It takes the place of the group's preview,
 * or goes after the tab that shows. A panel that is open already only shows, where it is.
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
  group.active = panel;
  group.preview = panel;
  unfoldAround(next, groupId);
  return next;
}

/** Keeps a preview as a normal tab, as a double click on it or a first edit does. */
export function keepTab(state: Layout, panel: string): Layout {
  const at = locate(state, panel);
  if (at?.kind !== 'group' || at.holder.preview !== panel) {
    return state;
  }
  const next = structuredClone(state);
  delete groupAt(next, at.holder.id).preview;
  return next;
}
