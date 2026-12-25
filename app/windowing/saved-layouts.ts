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

/**
 * The one rule for a layout's name. A name shows with no space round it, and every name with one
 * `key` is the same layout's, whatever its case.
 */
export function layoutName(name: string): { shown: string; key: string } {
  const shown = name.trim();
  return { shown, key: shown.toLowerCase() };
}

/** Whether two names are the same layout's. */
const sameName = (one: string, other: string) => layoutName(one).key === layoutName(other).key;

/** The built-in layout a name is, as its own name has it, if it is one. */
export const builtInNamed = (builtIn: readonly string[], name: string) =>
  builtIn.find((each) => sameName(each, name));

/** The layout saved under a name, if one is. */
export const layoutNamed = (saved: readonly SavedLayout[], name: string) =>
  saved.find((each) => sameName(each.name, name));

/** The layouts with one saved under a name: in place of one by that name, or else at the end. */
export function withLayout(saved: readonly SavedLayout[], name: string, layout: Layout) {
  const added = { name: layoutName(name).shown, layout };
  const at = saved.findIndex((each) => sameName(each.name, added.name));
  return at === -1 ? [...saved, added] : saved.with(at, added);
}

/** The layouts without the one saved under a name. */
export const withoutLayout = (saved: readonly SavedLayout[], name: string) =>
  saved.filter((each) => !sameName(each.name, name));
