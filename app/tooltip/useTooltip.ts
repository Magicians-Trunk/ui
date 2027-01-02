/**
 * Which control's tooltip shows, and when. Every control keeps its `title`, which names or
 * describes it for assistive technology and is what its tooltip says. While the pointer rests on
 * the control, the page empties its `title`. That keeps the system from drawing a second,
 * unscaled tooltip over the page's. The `title` comes back when the pointer leaves. While the
 * tooltip shows, it is the control's description. The pointer can go from the control onto the
 * tooltip, and the tooltip stays while it is there. The tooltip takes nothing from the pointer: a
 * press, a hover and a turn of the wheel there go to what is under it. So the page knows by the
 * pointer's place, never by its target, that it is on the tooltip. A menu item's tooltip sits
 * beside the menu, and stays while the pointer crosses the menu to it.
 * A tooltip that the pointer brought gives where the pointer was as it showed, to sit there, as
 * the system's own help tags do. It stays there as the pointer moves on. One that the keyboard
 * brought gives none, and sits beside its control. When the pointer rests on a control that the
 * keyboard reached, such as one a dialog focuses as it opens, the tooltip becomes the pointer's.
 * It sits at the pointer, the page empties the `title`, and the tooltip goes when the pointer
 * leaves.
 *
 * An area with the `data-tooltip-group` mark keeps its tooltips to itself while the app turns that
 * group off, and the system draws none in their place. A disabled control's reason, an icon's
 * tooltip and one with the mark `data-tooltip="always"`, which explains a term, show all the same.
 * An icon's tooltip also goes, but only while its group also asks to hide its icons' tooltips.
 * The tooltip of a name cut off to fit also shows, such as a long title in a list, a tab or a
 * select's value. It gives the whole name before what the control says, unless that already starts
 * with the name as a sentence of its own, or says only the name, as "Shows Inspector" does. The tooltip only shows the whole name: the control's description stays its `title`,
 * since its name always shows whole.
 * A row of a list has the mark `data-tooltip="name"`, and its name as its `title`. Its tooltip shows
 * only while the name is cut off, whatever its group says, and gives the name alone. A row with
 * another text that can be cut has that text in its `title` too, on a line of its own.
 * A menu item that opens a submenu shows none, as it would cover the submenu, unless its group is on
 * and asks for these tooltips. Its reason shows all the same while it is disabled. The tooltip then
 * waits for its whole delay, so the submenu is open and it sits on the side away from it.
 * The groups are the app's own: an area in a group the app does not name shows its tooltips.
 *
 * While a menu or a select's list is open, only its own items' tooltips show, beside it. A tooltip
 * of a control elsewhere on the page would be over or under it. One that opens takes away the
 * tooltip that shows.
 */
import { onBeforeUnmount, onMounted, ref, shallowRef, toValue, useId } from 'vue';
import type { MaybeRefOrGetter, Ref, ShallowRef } from 'vue';
import { heldIn, lostPlace, submenuItem, toldOf, tooltipAt, tooltipGap } from './place.ts';
import type { Point, Tooltip } from './place.ts';
import { remIn } from '../theme/rem.ts';
import { cutIn, isNameAlone, saidOf } from './tooltip-words.ts';
import { CARRYING, isElement } from '../windowing/follow-press.ts';
import type { Rect } from '../windowing/layout.ts';

/** How long the pointer rests on a control before its tooltip shows, near the system's own. */
export const TOOLTIP_DELAY_MS = 700;
/** How soon after one tooltip goes another may show with no wait, as the pointer moves along. */
const MOVING_ON_MS = 300;

/** Adds or takes away one id in an element's `aria-describedby`. */
function describe(element: HTMLElement, id: string, on: boolean) {
  const ids = (element.getAttribute('aria-describedby') ?? '').split(' ').filter((one) => one);
  const kept = on ? [...new Set([...ids, id])] : ids.filter((one) => one !== id);
  if (kept.length > 0) {
    element.setAttribute('aria-describedby', kept.join(' '));
  } else {
    element.removeAttribute('aria-describedby');
  }
}

/** What a group of tooltips shows. */
export interface TooltipGroupChoice {
  /** Whether its tooltips show. */
  shown: boolean;
  /** Whether its icons' tooltips go too, while its tooltips do not show. */
  hideIcons: boolean;
  /** Whether a menu item that opens a submenu shows its tooltip too, while its tooltips show. */
  submenus?: boolean;
}

/** An app's tooltip groups by the name its areas carry in `data-tooltip-group`. */
export type TooltipGroups = Readonly<Record<string, TooltipGroupChoice>>;

/**
 * A menu open on the page, a right-click menu among them, and not one on its way out. Or the list
 * of a select, which says that it is open. A list that is always on the page says nothing.
 */
const OPEN_MENU = '[role=menu]:not([data-state=closed]), [role=listbox][data-state=open]';

/** Whether a menu is open and the control is not in it, so that its tooltip would meet the menu. */
const besideOpenMenu = ({ told, anchor }: Tooltip) =>
  document.querySelector(OPEN_MENU) !== null &&
  told.closest(OPEN_MENU) === null &&
  anchor.closest(OPEN_MENU) === null;

/** What the person cannot use now, and says why. */
const DISABLED = '[aria-disabled=true], :disabled';

/** What the app chose for the group that a control is in, if it is in one that the app names. */
function choiceFor({ anchor }: Tooltip, groups: TooltipGroups) {
  const group = anchor.closest<HTMLElement>('[data-tooltip-group]')?.dataset.tooltipGroup;
  return group !== undefined && Object.hasOwn(groups, group) ? groups[group] : undefined;
}

/** Whether a control's tooltip shows, as the app has its group's tooltips. */
function tooltipShows({ told, anchor }: Tooltip, groups: TooltipGroups) {
  const marked = (selector: string) => told.closest(selector) ?? anchor.closest(selector);
  if (marked(DISABLED)) {
    return true;
  }
  if (isNameAlone({ told })) {
    return cutIn({ told, anchor }).length > 0;
  }
  const choice = choiceFor({ told, anchor }, groups);
  if (submenuItem(anchor)) {
    return choice?.shown === true && choice.submenus === true;
  }
  if (marked('[data-tooltip=always]')) {
    return true;
  }
  if (cutIn({ told, anchor }).length > 0) {
    return true;
  }
  if (!choice || choice.shown) {
    return true;
  }
  return told.textContent.trim() === '' && !choice.hideIcons;
}

/** Whether what the pointer went into is inside one of these. */
const within = (into: EventTarget | null, ...held: (HTMLElement | null | undefined)[]) =>
  isElement(into) && held.some((each) => each?.contains(into));

/**
 * Whether a point is on a tooltip drawn at `box`, or on the gap between it and what it sits beside.
 * The pixel more than the gap is the edge of what it sits beside, so the pointer never leaves both.
 */
function isOn(box: Rect, { x, y }: Point) {
  const reach = tooltipGap(remIn(document)) + 1;
  return (
    x >= box.x - reach &&
    x <= box.x + box.w + reach &&
    y >= box.y - reach &&
    y <= box.y + box.h + reach
  );
}

/** What the page's changes to a held control do to its tooltip. */
interface TitleHeard {
  /** The page gave the control this `title`, which the tooltip now says. */
  said(now: string): unknown;
  /** The page took the `title` or the control away, or opened a menu that the tooltip would meet. */
  gone(): void;
  /** Takes the control up anew, once it is let go. */
  again(): void;
}

/** Keeps a held control's new `title` held, and empty again while it is under the pointer. */
function retitled(told: HTMLElement, emptied: boolean, heard: TitleHeard) {
  const now = told.getAttribute('title');
  if (now === '' && emptied) {
    return;
  }
  if (!now) {
    heard.gone();
    return;
  }
  if (isNameAlone({ told })) {
    // A new name can be cut where the last one was whole, and the other way round.
    heard.gone();
    heard.again();
    return;
  }
  told.dataset.heldTitle = now;
  heard.said(now);
  if (emptied) {
    told.setAttribute('title', '');
  }
}

/**
 * Holds a control's `title` for its tooltip, empty while it is under the pointer, and hears the page
 * change it, to show the new text and keep it held. Hears the control, or what says its
 * tooltip, leave the page too, and a menu open elsewhere on it. Gives back what stops hearing.
 */
function holdTitle({ told, anchor }: Tooltip, emptied: boolean, heard: TitleHeard) {
  told.dataset.heldTitle = toldOf(told);
  if (emptied) {
    told.setAttribute('title', '');
  }
  const titles = new MutationObserver(() => retitled(told, emptied, heard));
  titles.observe(told, { attributes: true, attributeFilter: ['title'] });
  const page = new MutationObserver(() => {
    if (!told.isConnected || !anchor.isConnected || besideOpenMenu({ told, anchor })) {
      heard.gone();
    }
  });
  page.observe(document, { childList: true, subtree: true });
  return () => {
    titles.disconnect();
    page.disconnect();
  };
}

/** Gives a held control its `title` back, as the page last set it. */
function giveTitle(told: HTMLElement, emptied: boolean) {
  if (emptied && told.getAttribute('title') === '') {
    told.title = told.dataset.heldTitle!;
  }
  delete told.dataset.heldTitle;
}

/** A page's tooltip, as {@link useTooltip} gives it. */
export interface PageTooltip {
  /** The tooltip's id, which the control that it describes names. */
  id: string;
  /** Whether the tooltip shows. */
  open: Ref<boolean>;
  /** What the tooltip sits beside. */
  target: ShallowRef<HTMLElement | undefined>;
  /** What it says: a control's `title`, as `text`, and what shows before it, as `lead`. */
  said: Ref<{ lead: string; text: string }>;
  /** Where the pointer was as the tooltip showed, while the pointer brought it. */
  pointer: ShallowRef<Point | undefined>;
  /**
   * Where the page drew the tooltip, which the page gives. The pointer can then go onto it. A page
   * that draws it in another view gives none.
   */
  drawnAt: ShallowRef<Rect | undefined>;
}

/** The page's tooltip, for the controls whose tooltip the app's `groups` show: all, with none. */
export function useTooltip(groups: MaybeRefOrGetter<TooltipGroups> = {}): PageTooltip {
  const id = useId();
  /** What the tooltip sits beside. */
  const target = shallowRef<HTMLElement>();
  const said = ref({ lead: '', text: '' });
  const open = ref(false);
  /** Where the pointer was as the tooltip showed, while the pointer brought it. */
  const pointer = shallowRef<Point>();
  const drawnAt = shallowRef<Rect>();
  /** Where the pointer is now, as the page last heard it. */
  let lastPointer: Point = { x: 0, y: 0 };
  let held: HTMLElement | undefined;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  let closedAt = Number.NEGATIVE_INFINITY;
  /** Whether the held `title` is empty, as it is under the pointer. */
  let emptied = false;
  let stopHearing: (() => void) | undefined;

  /** Lets the control go: its `title` back as the page last set it, and its description its own. */
  function release() {
    stopHearing?.();
    if (held) {
      giveTitle(held, emptied);
    }
    if (target.value) {
      describe(target.value, id, false);
    }
    emptied = false;
    held = undefined;
    target.value = undefined;
    pointer.value = undefined;
    drawnAt.value = undefined;
  }

  function close() {
    clearTimeout(waiting);
    closedAt = open.value ? Date.now() : closedAt;
    open.value = false;
    release();
  }

  /** Takes up a control: its tooltip shows after the delay, or at once as the pointer moves on. */
  function hold({ told, anchor }: Tooltip, underPointer: boolean) {
    if (told === held && (emptied || !underPointer)) {
      return;
    }
    const moving = open.value || Date.now() - closedAt < MOVING_ON_MS;
    close();
    held = told;
    target.value = anchor;
    emptied = underPointer;
    stopHearing = holdTitle({ told, anchor }, emptied, {
      said: (now) => (said.value = saidOf({ told, anchor }, now)),
      again: () => hold({ told, anchor }, underPointer),
      gone: close,
    });
    said.value = saidOf({ told, anchor }, toldOf(told));
    const show = () => {
      if (besideOpenMenu({ told, anchor }) || lostPlace(anchor, underPointer)) {
        close();
        return;
      }
      describe(anchor, id, true);
      pointer.value = underPointer ? { ...lastPointer } : undefined;
      open.value = true;
    };
    if (!tooltipShows({ told, anchor }, toValue(groups))) {
      return;
    }
    if (moving && !submenuItem(anchor)) {
      show();
    } else {
      waiting = setTimeout(show, TOOLTIP_DELAY_MS);
    }
  }

  hearWhileMounted({
    hold,
    pointed: (at) => {
      lastPointer = at;
    },
    close,
    left: (into) => emptied && !within(into, heldIn(target.value!)),
    under: (at) => emptied && drawnAt.value !== undefined && isOn(drawnAt.value, at),
    heldByKeys: () => !emptied,
  });
  return { id, open, target, said, pointer, drawnAt };
}

/** Hears the page while the tooltip is mounted, and closes the tooltip as it goes. */
function hearWhileMounted(tooltip: TooltipControl) {
  const removers: (() => void)[] = [];
  onMounted(() => removers.push(...heardBy(tooltip)));
  onBeforeUnmount(() => {
    for (const remove of removers.splice(0)) {
      remove();
    }
    tooltip.close();
  });
}

/** What the page's events do to the tooltip. */
interface TooltipControl {
  hold(found: Tooltip, underPointer: boolean): void;
  /** The pointer is at this point of the page. */
  pointed(at: Point): void;
  close(): void;
  /** Whether the pointer that brought the tooltip, gone into this, is off its control. */
  left(into: EventTarget | null): boolean;
  /** Whether this point is under the tooltip that the pointer brought. */
  under(at: Point): boolean;
  /** Whether the keyboard brought the tooltip, if one shows. */
  heldByKeys(): boolean;
}

/** Hears the whole page, before any control does, so that a control's own handlers miss none. */
function hear<K extends keyof DocumentEventMap>(
  type: K,
  heard: (event: DocumentEventMap[K]) => void,
) {
  document.addEventListener(type, heard, true);
  return () => document.removeEventListener(type, heard, true);
}

/** Where the pointer is in the page. */
const pointOf = ({ clientX, clientY }: MouseEvent): Point => ({ x: clientX, y: clientY });

/** Whether a press carries a tab or a group now (`windowing/follow-press.ts`). */
const carrying = () => document.documentElement.dataset[CARRYING] !== undefined;

/**
 * Shows a tooltip when the pointer rests on a control or the keyboard reaches it. Takes it away
 * when the pointer leaves both the control and the tooltip, and on a press, a key that closes, a
 * scroll, a turn of the wheel on the tooltip, or a right-click menu that opens. While the pointer
 * is on the tooltip, no control under it brings its own. A focus that a click gives shows nothing. While a press
 * carries a tab, nothing shows, the carried tab's own tooltip included, so none covers the drop's
 * words. Gives back what stops hearing.
 */
function heardBy(tooltip: TooltipControl) {
  let byKeys = false;
  /** Whether the pointer is on the tooltip, over something other than its control. */
  let resting = false;

  /** The pointer came to something, or off the tooltip onto it. */
  function over(event: PointerEvent) {
    resting = tooltip.left(event.target) && tooltip.under(pointOf(event));
    const found = resting ? undefined : tooltipAt(event.target);
    if (found) {
      tooltip.hold(found, true);
    }
  }

  return [
    hear('pointermove', (event) => {
      if (carrying()) {
        tooltip.close();
        return;
      }
      tooltip.pointed(pointOf(event));
      if (!resting || tooltip.under(pointOf(event))) {
        return;
      }
      if (tooltip.left(event.target)) {
        tooltip.close();
      }
      over(event);
    }),
    hear('pointerover', (event) => {
      if (carrying()) {
        return;
      }
      tooltip.pointed(pointOf(event));
      over(event);
    }),
    hear('pointerout', (event) => {
      const onto = event.relatedTarget !== null && tooltip.under(pointOf(event));
      if (!onto && tooltip.left(event.relatedTarget)) {
        tooltip.close();
      }
    }),
    hear('focusin', (event) => {
      const found = byKeys ? tooltipAt(event.target) : undefined;
      if (found) {
        tooltip.hold(found, false);
      }
    }),
    hear('focusout', () => {
      if (tooltip.heldByKeys()) {
        tooltip.close();
      }
    }),
    hear('keydown', (event) => {
      byKeys = true;
      if (event.key === 'Escape') {
        tooltip.close();
      }
    }),
    hear('pointerdown', () => {
      byKeys = false;
      resting = false;
      tooltip.close();
    }),
    hear('scroll', () => tooltip.close()),
    // What is under the tooltip can use the turn for itself, and move with no scroll.
    hear('wheel', (event) => {
      if (tooltip.under(pointOf(event))) {
        tooltip.close();
      }
    }),
    // A right-click menu, from the pointer or the keyboard, opens over where the tooltip was.
    hear('contextmenu', () => tooltip.close()),
  ];
}
