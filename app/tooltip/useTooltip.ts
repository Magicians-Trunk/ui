/**
 * Which control's tooltip shows, and when. Every control keeps its `title`, which names or
 * describes it for assistive technology and is what its tooltip says. While the pointer rests on
 * the control, the page empties its `title`. That keeps the system from drawing a second,
 * unscaled tooltip over the page's. The `title` comes back when the pointer leaves. While the
 * tooltip shows, it is the control's description. The pointer can go from the control onto the
 * tooltip, where the page lets the tooltip take the pointer, and the tooltip stays while it is
 * there. A menu item's tooltip sits beside the menu, and stays while the pointer crosses the menu
 * to it.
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
 * with the name as a sentence of its own. The tooltip only shows the whole name: the control's description stays its `title`,
 * since its name always shows whole.
 * A menu item that opens a submenu shows none, as it would cover the submenu, unless its group is on
 * and asks for these tooltips. Its reason shows all the same while it is disabled. The tooltip then
 * waits for its whole delay, so the submenu is open and it sits on the side away from it.
 * The groups are the app's own: an area in a group the app does not name shows its tooltips.
 *
 * While a menu is open, only its own items' tooltips show, beside it. A tooltip of a control
 * elsewhere on the page would be over or under the menu. A menu that opens takes away the tooltip
 * that shows.
 */
import { onBeforeUnmount, onMounted, ref, shallowRef, toValue, useId } from 'vue';
import type { MaybeRefOrGetter } from 'vue';
import { heldIn, submenuItem, toldOf, tooltipAt } from './place.ts';
import type { Point, Tooltip } from './place.ts';
import { CARRYING } from '../windowing/follow-press.ts';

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

/** A menu open on the page, a right-click menu among them, and not one on its way out. */
const OPEN_MENU = '[role=menu]:not([data-state=closed])';

/** Whether a menu is open and the control is not in it, so that its tooltip would meet the menu. */
const besideOpenMenu = ({ told, anchor }: Tooltip) =>
  document.querySelector(OPEN_MENU) !== null &&
  told.closest(OPEN_MENU) === null &&
  anchor.closest(OPEN_MENU) === null;

/** What the person cannot use now, and says why. */
const DISABLED = '[aria-disabled=true], :disabled';

/** What cuts its text off with an ellipsis where it runs out of room. */
const CUT = '.truncate';

/** What starts or ends a run of text with a space of its own. */
const SPACE_FIRST = /^\s/u;
const SPACE_LAST = /\s$/u;

/** Whether the page draws a gap between two parts that meet, with a margin on either. */
function drawnApart(before: Element, after: Element) {
  const end = Number.parseFloat(getComputedStyle(before).marginInlineEnd);
  const start = Number.parseFloat(getComputedStyle(after).marginInlineStart);
  return end > 0 || start > 0;
}

/** What a node of a name reads as: a part's text or a run of text, and a comment as nothing. */
function textOf(node: ChildNode) {
  if (node instanceof Element) {
    return node.textContent;
  }
  return node instanceof Text ? node.data : '';
}

/**
 * The whole of a name as it reads. A name in parts that sit side by side, such as a search result's
 * path, title and text, can keep them apart by their margins, not by a space. A space goes where
 * the page draws that gap, unless a space is already there. Parts that meet with no gap, such as
 * the highlights in a word, read as one word. A comment the page left in place of a part reads as
 * nothing.
 */
function wholeName(box: HTMLElement) {
  let name = '';
  let before: Element | undefined;
  for (const node of box.childNodes) {
    const part = node instanceof Element ? node : undefined;
    const text = textOf(node);
    if (text !== '') {
      const gap =
        before !== undefined &&
        part !== undefined &&
        drawnApart(before, part) &&
        !SPACE_LAST.test(name) &&
        !SPACE_FIRST.test(text);
      name += gap ? ` ${text}` : text;
      before = part;
    }
  }
  return name.trim();
}

/** The names cut off to fit in a control or in what shows its tooltip, each whole. */
function cutIn({ told, anchor }: Tooltip) {
  const boxes = new Set(
    [told, anchor].flatMap((at) =>
      at.matches(CUT) ? [at] : [...at.querySelectorAll<HTMLElement>(CUT)],
    ),
  );
  return [...boxes]
    .filter((box) => box.scrollWidth > box.clientWidth)
    .map(wholeName)
    .filter((name) => name !== '');
}

/** What already ends a sentence, so that a name that ends in it takes no period of its own. */
const ENDED = /[.?!…]$/u;

/** A name as the sentence that starts a tooltip. */
const sentenceOf = (name: string) => (ENDED.test(name) ? name : `${name}.`);

/** Whether what a control says starts with a name, as a line or a sentence of its own. */
const startsWith = (said: string, name: string) =>
  [`${name}\n`, `${sentenceOf(name)}\n`, `${sentenceOf(name)} `].some((start) =>
    `${said}\n`.startsWith(start),
  );

/**
 * What a control's tooltip shows before its `title`: the whole of each name cut off to fit, unless
 * the `title` starts with it.
 */
const leadOf = (found: Tooltip, said: string) =>
  cutIn(found)
    .filter((name) => !startsWith(said, name))
    .map((name) => `${sentenceOf(name)} `)
    .join('');

/** What a control's tooltip says: its `title`, as `text`, and what shows before it, as `lead`. */
const saidOf = (found: Tooltip, said: string) => ({ lead: leadOf(found, said), text: said });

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
  into instanceof Node && held.some((each) => each?.contains(into));

/** What the page's changes to a held control do to its tooltip. */
interface TitleHeard {
  /** The page gave the control this `title`, which the tooltip now says. */
  said(now: string): void;
  /** The page took the `title` or the control away. */
  gone(): void;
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
  told.dataset.heldTitle = now;
  heard.said(now);
  if (emptied) {
    told.setAttribute('title', '');
  }
}

/**
 * Holds a control's `title` for its tooltip, empty while it is under the pointer, and hears the page
 * change it, to show the new text and keep it held. Hears the control, or what says its
 * tooltip, leave the page too. Gives back
 * what stops hearing.
 */
function holdTitle({ told, anchor }: Tooltip, emptied: boolean, heard: TitleHeard) {
  told.dataset.heldTitle = toldOf(told);
  if (emptied) {
    told.setAttribute('title', '');
  }
  const titles = new MutationObserver(() => retitled(told, emptied, heard));
  titles.observe(told, { attributes: true, attributeFilter: ['title'] });
  const page = new MutationObserver(() => {
    if (!told.isConnected || !anchor.isConnected) {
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

/** The page's tooltip, for the controls whose tooltip the app's `groups` show: all, with none. */
export function useTooltip(groups: MaybeRefOrGetter<TooltipGroups> = {}) {
  const id = useId();
  /** What the tooltip sits beside. */
  const target = shallowRef<HTMLElement>();
  const said = ref({ lead: '', text: '' });
  const open = ref(false);
  /** Where the pointer was as the tooltip showed, while the pointer brought it. */
  const pointer = shallowRef<Point>();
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
  }

  function close() {
    clearTimeout(waiting);
    if (open.value) {
      closedAt = Date.now();
    }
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
      said: (now) => {
        said.value = saidOf({ told, anchor }, now);
      },
      gone: close,
    });
    said.value = saidOf({ told, anchor }, toldOf(told));
    const show = () => {
      if (besideOpenMenu({ told, anchor })) {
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
    left: (into) => emptied && !within(into, heldIn(target.value!), document.getElementById(id)),
    heldByKeys: () => !emptied,
  });
  return { id, open, target, said, pointer, close };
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
  /** Whether the pointer that brought the tooltip, gone into this, is off its control and off it. */
  left(into: EventTarget | null): boolean;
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

/** Whether a press carries a tab or a group now (`windowing/follow-press.ts`). */
const carrying = () => document.documentElement.dataset[CARRYING] !== undefined;

/**
 * Shows a tooltip when the pointer rests on a control or the keyboard reaches it. Takes it away
 * when the pointer leaves both the control and the tooltip, and on a press, a key that closes, a
 * scroll, or a right-click menu that opens. A focus that a click gives shows nothing. While a press
 * carries a tab, nothing shows, the carried tab's own tooltip included, so none covers the drop's
 * words. Gives back what stops hearing.
 */
function heardBy(tooltip: TooltipControl) {
  let byKeys = false;
  return [
    hear('pointermove', (event) => {
      if (carrying()) {
        tooltip.close();
      } else {
        tooltip.pointed({ x: event.clientX, y: event.clientY });
      }
    }),
    hear('pointerover', (event) => {
      if (carrying()) {
        return;
      }
      tooltip.pointed({ x: event.clientX, y: event.clientY });
      const found = tooltipAt(event.target);
      if (found) {
        tooltip.hold(found, true);
      }
    }),
    hear('pointerout', (event) => {
      if (tooltip.left(event.relatedTarget)) {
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
      tooltip.close();
    }),
    hear('scroll', () => tooltip.close()),
    // A right-click menu, from the pointer or the keyboard, opens over where the tooltip was.
    hear('contextmenu', () => tooltip.close()),
  ];
}
