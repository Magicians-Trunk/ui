/**
 * Layouts saved under a name, as an app keeps them for Window > Layouts. The app's built-in
 * layouts, Default first, are always there, and are never among those saved: nobody can delete one
 * or save under its name, as Scrivener's own built-in layouts can't be changed (L&L manual 12.3.6,
 * The Built-In Layouts). A name is the same layout's whatever its case. A save under a name that
 * the store already has replaces that layout. What a saved layout holds is the app's.
 */
import type { Layout } from './layout.ts';

/** The name of the layout a window starts with, which every app has built in. */
export const DEFAULT_LAYOUT = 'Default';

/** A layout saved under its name. */
export interface SavedLayout {
  name: string;
  layout: Layout;
}

/** Whether two names are the same layout's, whatever their case. */
const sameName = (one: string, other: string) => one.toLowerCase() === other.toLowerCase();

/** The built-in layout a name is, as its own name has it, if it is one. */
export const builtInNamed = (builtIn: readonly string[], name: string) =>
  builtIn.find((each) => sameName(each, name.trim()));

/** The layout saved under a name, if one is. */
export const layoutNamed = (saved: readonly SavedLayout[], name: string) =>
  saved.find((each) => sameName(each.name, name.trim()));

/** The layouts with one saved under a name: in place of one by that name, or else at the end. */
export function withLayout(saved: readonly SavedLayout[], name: string, layout: Layout) {
  const added = { name: name.trim(), layout };
  const at = saved.findIndex((each) => sameName(each.name, added.name));
  return at === -1 ? [...saved, added] : saved.with(at, added);
}

/** The layouts without the one saved under a name. */
export const withoutLayout = (saved: readonly SavedLayout[], name: string) =>
  saved.filter((each) => !sameName(each.name, name));
