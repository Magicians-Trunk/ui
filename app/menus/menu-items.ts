/**
 * The one way the app draws an in-app menu's items: a disabled or unavailable item shows only its
 * label. Its reason is never a line under it. It is the item's tooltip (`title`) and its
 * accessible description, whatever the item got. MagiciansContextMenu and MagiciansDropdownMenu
 * pass every item through here, so no menu can print a reason inline.
 */

import { firstStretches } from './menu-stretches.ts';

/** What of a menu item, as Nuxt UI's context and dropdown menus take it, this reads. */
export interface MenuItemShape {
  type?: string;
  description?: string;
  title?: string;
  disabled?: boolean;
  'aria-disabled'?: boolean | 'true' | 'false';
  'aria-description'?: string;
  children?: MenuItemShape[] | MenuItemShape[][];
}

/**
 * Whether the person cannot choose an item now: disabled, or unavailable and in the keys' reach.
 */
export const isOff = (item: MenuItemShape) =>
  item.disabled === true || item['aria-disabled'] === true || item['aria-disabled'] === 'true';

/** An item as the menu draws it: what it got, less a description and a submenu of an off item. */
export type ShownItem<Item> = Omit<Item, 'description'> & { description?: string };

/** The items whose submenus are made as something reads them (`opensLater`). */
const later = new WeakSet<object>();

/** Whether an item's submenu is made only as something reads it, so nothing walks it before. */
export const isLater = (item: object) => later.has(item);

/** The properties of an item, with a submenu that `under` makes once, as something reads it. */
function withLater(item: object, under: () => unknown): PropertyDescriptorMap {
  let made: { children: unknown } | undefined;
  return {
    ...Object.getOwnPropertyDescriptors(item),
    children: { enumerable: true, get: () => (made ??= { children: under() }).children },
  };
}

/**
 * An item with a submenu that `under` makes once, as the menu draws the item. So a menu can hold a
 * tree of thousands of items, and makes only the levels that the person opens and the one below.
 */
export function opensLater<Item extends object, Children>(
  item: Item,
  under: () => Children,
): Item & { children: Children } {
  const opening: Item & { children: Children } = Object.create(
    Object.prototype,
    withLater(item, under),
  );
  later.add(opening);
  return opening;
}

/** Whether a menu's items are in groups. */
const grouped = <Item>(items: Item[] | Item[][]): items is Item[][] =>
  items.some((entry) => Array.isArray(entry));

/**
 * One item as the menu draws it: an off item without its description, the reason in its tooltip. An
 * off item that opens a submenu goes without its children, as Nuxt UI gives the item of a submenu no
 * reason, and its keys would open it.
 */
function shownItem<Item extends MenuItemShape>(item: Item): ShownItem<Item> {
  if (isLater(item) && !isOff(item)) {
    return laterItem(item);
  }
  const { description, ...rest } = item;
  if (!isOff(item)) {
    return {
      ...rest,
      ...(description === undefined ? {} : { description }),
      ...(item.children === undefined ? {} : { children: withoutInlineReasons(item.children) }),
    };
  }
  const reason = item['aria-description'] ?? description ?? item.title;
  const said = reason === undefined ? {} : { title: reason, 'aria-description': reason };
  return { ...rest, ...said, children: undefined };
}

/** An item whose submenu is made later, as the menu draws it: its submenu goes through here too. */
function laterItem<Item extends MenuItemShape>(item: Item): ShownItem<Item> {
  const shown: ShownItem<Item> = Object.create(
    Object.prototype,
    withLater(item, () => {
      const under = withoutInlineReasons(item.children!);
      return grouped(under) ? firstStretches(shown, under) : under;
    }),
  );
  later.add(shown);
  return shown;
}

/**
 * A menu's items, in groups or not, as the menu draws them: no off item carries its reason as text.
 */
export function withoutInlineReasons<Item extends MenuItemShape>(items: Item[]): ShownItem<Item>[];
export function withoutInlineReasons<Item extends MenuItemShape>(
  items: Item[][],
): ShownItem<Item>[][];
export function withoutInlineReasons<Item extends MenuItemShape>(
  items: Item[] | Item[][],
): ShownItem<Item>[] | ShownItem<Item>[][];
export function withoutInlineReasons<Item extends MenuItemShape>(
  items: Item[] | Item[][],
): ShownItem<Item>[] | ShownItem<Item>[][] {
  return grouped(items)
    ? items.map((group) => group.map((item) => shownItem(item)))
    : items.map((item) => shownItem(item));
}
