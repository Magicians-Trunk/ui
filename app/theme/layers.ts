/**
 * The order the page's layers paint in, kept here so that every layer above the page has its
 * setting in one place, by name, rather than by a number in each component.
 *
 * - The page, and every surface opened over it: menus, context menus, popovers, selects, modals
 *   and slideovers. None sets a layer of its own, so each paints over the ones opened before it,
 *   as a menu in a modal paints over the modal.
 * - `toasts` (100): Nuxt UI's toaster, which sets this itself, over every surface.
 * - `tooltip` (200): the one tooltip, over everything, so the surface its control is in, a toast
 *   among them, never hides it. While a menu is open only its own items' tooltips show, beside
 *   it, so none is over or under the menu (`useTooltip`).
 */
export const LAYERS = {
  /** Nuxt UI's toaster, in its own `z-[100]`. */
  toasts: 100,
  /** The one tooltip, over every surface and toast. */
  tooltip: 200,
} as const;
