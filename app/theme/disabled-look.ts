/**
 * How the app draws what the person cannot use but can still reach, with the `aria-disabled`
 * mark. It is at 75%, as Nuxt UI draws a disabled control, and the pointer says it will not go.
 * An app's Nuxt UI slots (its app.config.ts) and its own controls all take it from here.
 */
export const DISABLED_LOOK = 'aria-disabled:cursor-not-allowed aria-disabled:opacity-75';

/**
 * How the app draws an icon-only button that the person cannot use, with the `aria-disabled`
 * mark: its icon greyed out in the theme's disabled icon colour, at full strength, so it reads
 * at 3:1 and stays apart from an enabled icon. An app's own icon buttons take it from here, and
 * the theme gives Nuxt UI's icon-only buttons the same look. Where the person asks for more
 * contrast, the colour is stronger, and `--disabled-opacity` keeps the icon from the dim that other
 * disabled controls take there.
 */
export const ICON_DISABLED_LOOK =
  'aria-disabled:cursor-not-allowed aria-disabled:text-(--ui-icon-disabled) aria-disabled:[--disabled-opacity:1]';

/**
 * How the app draws a filled icon button that the person cannot use, such as a pressed toggle,
 * with the `aria-disabled` mark: its fill goes grey and its icon muted, as the theme draws a
 * filled Nuxt UI icon-only button, so it stays apart from an enabled one.
 */
export const FILLED_DISABLED_LOOK =
  'aria-disabled:cursor-not-allowed aria-disabled:bg-accented aria-disabled:text-muted';

/**
 * How the app draws an area that still loads, `inert` and `aria-busy`: its text in the muted
 * colour, which reads at 4.5:1 in both themes. A dim over the whole area would not.
 */
export const BUSY_LOOK = 'text-muted';
