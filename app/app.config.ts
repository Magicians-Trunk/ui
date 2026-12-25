import { defineAppConfig } from '#imports';
import { TOOLTIP_FRAME, TOOLTIP_TEXT } from './tooltip/frame.ts';
import { DISABLED_LOOK } from './theme/disabled-look.ts';

/**
 * A focused control's outline, by its colour: the full colour, 2px wide and 2px off its edge. The
 * page shows between the two, and the outline reaches 3:1 against it. Nuxt UI's 3px in a quarter
 * of the colour falls short.
 */
const OFF = 'focus-visible:outline-2 focus-visible:outline-offset-2';
const FOCUSED = Object.entries({
  primary: `outline-primary ${OFF}`,
  warning: `outline-warning ${OFF}`,
  error: `outline-error ${OFF}`,
  neutral: `outline-inverted ${OFF}`,
});
/** A field that draws its own focus: one with no look of its own draws none. */
const fieldFocus = FOCUSED.map(([color, ring]) => ({
  color,
  variant: ['outline', 'soft', 'subtle', 'ghost'],
  class: ring,
}));
const tabFocus = FOCUSED.map(([color, ring]) => ({
  color,
  class: { trigger: ring, content: ring },
}));

export default defineAppConfig({
  ui: {
    colors: {
      primary: 'violet',
      neutral: 'zinc',
      learning: 'blue',
      tinkering: 'green',
      working: 'orange',
      professional: 'red',
    },
    button: {
      compoundVariants: [
        /**
         * Outlined primary has an edge in the full colour: at Nuxt UI's half, light mode falls
         * below 3:1.
         */
        {
          color: 'primary',
          variant: 'outline',
          class:
            'ring-primary disabled:text-muted disabled:ring-accented aria-disabled:text-muted aria-disabled:ring-accented',
        },
        /**
         * A filled primary that the person cannot use goes grey, rather than keep the colour at
         * 75%.
         */
        {
          color: 'primary',
          variant: 'solid',
          class:
            'disabled:bg-accented disabled:text-muted aria-disabled:bg-accented aria-disabled:text-muted',
        },
        /**
         * An icon-only button that the person cannot use greys its icon out, at full strength,
         * rather than keep its colour at 75%, which looks the same as an enabled one. A filled one
         * goes grey, as a filled primary does.
         */
        {
          square: true,
          variant: ['outline', 'soft', 'subtle', 'ghost', 'link'],
          class:
            'disabled:opacity-100 disabled:text-(--ui-icon-disabled) disabled:[--disabled-opacity:1] aria-disabled:opacity-100 aria-disabled:text-(--ui-icon-disabled) aria-disabled:[--disabled-opacity:1]',
        },
        {
          square: true,
          variant: 'solid',
          class:
            'disabled:bg-accented disabled:text-muted aria-disabled:bg-accented aria-disabled:text-muted',
        },
        ...FOCUSED.map(([color, ring]) => ({ color, class: ring })),
      ],
    },
    /** A ticked box that the person cannot use goes grey. */
    checkbox: {
      slots: {
        base: DISABLED_LOOK,
        indicator: '[[data-disabled]_&]:bg-accented [[data-disabled]_&]:text-muted',
      },
    },
    /**
     * In a row of tabs that the person cannot choose, the chosen tab's mark goes grey. A row of
     * pills fills its chosen tab itself, rather than slide under it a fill that it measures from
     * that tab's place. Such a fill can fall behind as the tabs change width. So the chosen tab's
     * name and mark are always on their own fill, which goes grey when the person cannot choose in
     * the row.
     */
    tabs: {
      slots: {
        indicator: 'group-has-[[data-state=active]:disabled]:bg-accented',
        trigger: `data-[state=active]:disabled:text-default ${DISABLED_LOOK} data-[state=active]:aria-disabled:text-default`,
      },
      compoundVariants: [
        {
          color: 'primary',
          variant: 'pill',
          class: {
            indicator: 'hidden',
            trigger:
              'data-[state=active]:bg-primary data-[state=active]:shadow-xs data-[state=active]:disabled:bg-accented data-[state=active]:aria-disabled:bg-accented',
          },
        },
        ...tabFocus,
      ],
    },
    input: { slots: { base: DISABLED_LOOK }, compoundVariants: fieldFocus },
    inputNumber: { compoundVariants: fieldFocus },
    textarea: { compoundVariants: fieldFocus },
    select: { slots: { base: DISABLED_LOOK }, compoundVariants: fieldFocus },
    navigationMenu: { slots: { link: DISABLED_LOOK } },
    dropdownMenu: { slots: { item: DISABLED_LOOK } },
    contextMenu: { slots: { item: DISABLED_LOOK } },
    /**
     * A tooltip of Nuxt UI's has the one tooltip's frame, with its padding on its text. So it
     * looks as the one tooltip does, and grows with the text size.
     */
    tooltip: { slots: { content: `h-auto p-0 ${TOOLTIP_FRAME}`, text: TOOLTIP_TEXT } },
    /**
     * A dialog's top and spacing are a window's: the bar's height and title, and the body's
     * padding. Its header keeps its whole height, title and all, and its body scrolls instead. In a
     * window too short for even that, the whole dialog scrolls.
     */
    modal: {
      slots: {
        header: 'min-h-12 shrink-0 px-4 py-2 sm:px-4',
        title: 'text-sm font-medium',
        body: 'p-4 sm:p-4',
        footer: 'p-4 sm:px-4',
      },
      compoundVariants: [
        { scrollable: false, fullscreen: false, class: { content: 'overflow-y-auto' } },
      ],
    },
  },
});
