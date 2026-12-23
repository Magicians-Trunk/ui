/**
 * What a tooltip sits beside: its `control`, an item's row across the `list` it is in, or the
 * `pointer` where it rested. For an item whose submenu is open on the right, it is the row across
 * the menu and its `submenu`. It has no page in it, so the main process can name it too.
 */
export type TooltipBy = 'control' | 'list' | 'submenu' | 'pointer';
