/**
 * The tooltip of a menu item that opens a submenu. Nuxt UI's menus pass on no `title` of such an
 * item, so the shared menus put it on the item's label, through the slot of that label.
 */
import { get } from '@nuxt/ui/utils';
import type { MenuItemShape } from './menu-items.ts';

/** What of an item, or of a menu's group of items, names the slot of its label. */
export type Titled = MenuItemShape & { slot?: string };

/** The `title` of an item that opens a submenu, if it has one. */
const submenuTitle = (item: MenuItemShape) => (item.children?.length ? item.title : undefined);

/** The label slots of the items, at any depth, that open a submenu and have a `title`. */
export function titledLabels(items: Titled[] | Titled[][]): string[] {
  const names = items
    .flat()
    .flatMap((item) => [
      ...(submenuTitle(item) === undefined
        ? []
        : [item.slot ? `${item.slot}-label` : 'item-label']),
      ...titledLabels(item.children ?? []),
    ]);
  return [...new Set(names)];
}

/** The `title` that goes on what a menu's slot draws: that of a submenu's item, on its label. */
export const titleIn = (name: string, scope: object): string | undefined =>
  name.endsWith('-label') ? submenuTitle(Reflect.get(scope, 'item')) : undefined;

/** What an item's label says, by the key that the app's attributes name, as Nuxt UI reads it. */
export function labelIn(scope: object, attrs: Record<string, unknown>): unknown {
  const key = [attrs.labelKey, attrs['label-key']].find((each) => typeof each === 'string');
  return get(Reflect.get(scope, 'item'), key ?? 'label');
}
