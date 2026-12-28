/**
 * Draws a long submenu in stretches, so that it opens at once however many items it has: the first
 * stretch as it opens, and one more each time the person comes near the end, by a scroll or with the
 * keys. A submenu that closes goes back to its first stretch.
 */
import { shallowReactive } from 'vue';

/** The most items of a group that a submenu draws at once. */
export const STRETCH = 100;

/** How near the last item the focus comes before the next stretch draws. */
const NEAR = 20;

/** A group drawn in stretches: the items that show, and every item. */
interface Stretched {
  shown: object[];
  all: readonly object[];
}

/** The long groups of each item's submenu, by the item. */
const stretched = new WeakMap<object, Stretched[]>();
/** The item that each label is of, for the submenus that draw in stretches. */
const labelled = new WeakMap<Element, object>();

/** The groups of an item's submenu, as it opens: a long group has its first stretch. */
export function firstStretches<Item extends object>(item: object, groups: Item[][]): Item[][] {
  const long: Stretched[] = [];
  const drawn = groups.map((all) => {
    if (all.length <= STRETCH) {
      return all;
    }
    const shown = shallowReactive(all.slice(0, STRETCH));
    long.push({ shown, all });
    return shown;
  });
  stretched.set(item, long);
  return drawn;
}

/** Keeps which item a label is of, by the scope of the label's slot. */
export const labels = (scope: object) => (label: unknown) => {
  if (label instanceof Element) {
    labelled.set(label, Reflect.get(scope, 'item'));
  }
};

/** Whether what scrolled has less than its own height left to scroll. */
const nearsEnd = ({ scrollHeight, scrollTop, clientHeight }: Element) =>
  scrollHeight - scrollTop - clientHeight < clientHeight;

/** Draws the submenu that a label opened further as the person nears its end. What it gives back ends that. */
export function drawsFurther(menu: HTMLElement, label: Element): () => void {
  const item = [...label.querySelectorAll('span')].map((part) => labelled.get(part)).find(Boolean);
  const long = (item && stretched.get(item)) ?? [];
  function further() {
    for (const { shown, all } of long) {
      shown.push(...all.slice(shown.length, shown.length + STRETCH));
    }
  }
  const scrolled = ({ target }: Event) =>
    target instanceof Element && nearsEnd(target) && further();
  const focused = ({ target }: Event) =>
    [...menu.querySelectorAll('[role^=menuitem]')].slice(-NEAR).some((near) => near === target) &&
    further();
  menu.addEventListener('scroll', scrolled, true);
  menu.addEventListener('focusin', focused);
  return () => {
    menu.removeEventListener('scroll', scrolled, true);
    menu.removeEventListener('focusin', focused);
    for (const { shown } of long) {
      shown.length = STRETCH;
    }
  };
}
