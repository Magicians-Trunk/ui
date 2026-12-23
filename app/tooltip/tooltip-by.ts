/**
 * What a tooltip sits beside: its `control`, an item's row across the `list` it is in, or the
 * `pointer` where it rested. A row in a submenu, or with one open, runs across each of those menus.
 * It is `submenu` where the menu next to the item's is on the right. It has no page in it, so the main process can name it too.
 */
export type TooltipBy = 'control' | 'list' | 'submenu' | 'pointer';
