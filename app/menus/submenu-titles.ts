/**
 * The tooltip of a menu item that opens a submenu, or that has a check. Nuxt UI's menus pass on no
 * `title` of such an item, so the shared menus put it on the item's label, through the slot of that
 * label.
 */
import { get } from '@nuxt/ui/utils';
import { isLater } from './menu-items.ts';
import type { MenuItemShape } from './menu-items.ts';

/** What of an item, or of a menu's group of items, names the slot of its label. */
export type Titled = MenuItemShape & { slot?: string };

/** The `title` of an item that opens a submenu or has a check, if it has one. */
const labelTitle = (item: MenuItemShape) =>
  item.children?.length || item.type === 'checkbox' ? item.title : undefined;

/** The slot of an item's label. */
const labelSlot = ({ slot }: Titled) => (slot ? `${slot}-label` : 'item-label');

/** The label slots of an item, and of those under it, whose `title` goes on the label. */
function labelsOf(item: Titled): string[] {
  if (isLater(item)) {
    return [labelSlot(item), 'item-label'];
  }
  const own = labelTitle(item) === undefined ? [] : [labelSlot(item)];
  return [...own, ...titledLabels(item.children ?? [])];
}

/**
 * The label slots of the items, at any depth, whose `title` goes on the label. What is under
 * an item whose submenu is made later (`opensLater`) isn't there to read, so its items use the plain
 * slot.
 */
export const titledLabels = (items: Titled[] | Titled[][]): string[] => [
  ...new Set(items.flat().flatMap(labelsOf)),
];

/** The `title` that goes on what a menu's slot draws: that of such an item, on its label. */
export const titleIn = (name: string, scope: object): string | undefined =>
  name.endsWith('-label') ? labelTitle(Reflect.get(scope, 'item')) : undefined;

/** What an item's label says, by the key that the app's attributes name, as Nuxt UI reads it. */
export function labelIn(scope: object, attrs: Record<string, unknown>): unknown {
  const key = [attrs.labelKey, attrs['label-key']].find((each) => typeof each === 'string');
  return get(Reflect.get(scope, 'item'), key ?? 'label');
}
