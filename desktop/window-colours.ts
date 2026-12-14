/**
 * What a window or view shows before its page paints, in each theme: Nuxt UI's tokens for the
 * zinc neutral, which the native side can't read from the page.
 */

/** A page's background, `--ui-bg`. */
export const pageBackground = (dark: boolean) => (dark ? '#18181b' : '#ffffff');

/** The frame's background, `--ui-bg-elevated`, and its window buttons' colour on it. */
export const frameColours = (dark: boolean) =>
  dark
    ? { color: '#27272a', symbolColor: '#d4d4d8' }
    : { color: '#f4f4f5', symbolColor: '#3f3f46' };
