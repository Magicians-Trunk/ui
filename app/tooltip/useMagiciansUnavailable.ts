/**
 * A control that the person cannot use now, and that says why, has the `aria-disabled` mark
 * rather than `disabled`. It stays in the tab order and under the pointer, so its reason reaches
 * the keyboard, the screen reader and the pointer alike. The page hears every press before any
 * control does, and drops one on such a control, so it does nothing, whatever its own handler.
 * That holds for a middle-click too, which would open a link in a new tab. Focus and the keys
 * that move it still go through.
 */
import { onBeforeUnmount, onMounted, watchPostEffect } from 'vue';
import type { ComponentPublicInstance, ShallowRef } from 'vue';
import { isElement, isKey } from '../windowing/follow-press.ts';

/** Something with the unavailable mark. */
const UNAVAILABLE = '[aria-disabled=true]';
/**
 * What a person can press. A card or wrapper with the unavailable mark only looks it: what is
 * inside it still works. So only the control itself drops a press.
 */
const CONTROLS =
  'button, a, input, select, textarea, [role=button], [role=link], [role=tab], [role=menuitem], [role=option], [role=combobox], [role=checkbox], [role=radio], [role=switch]';
/** The keys that use a control, and those that open a menu or list from one. */
const USING = new Set(['Enter', ' ']);
const OPENING = new Set(['ArrowUp', 'ArrowDown']);
/** What opens a menu or list: a select's trigger is a combobox, with no `aria-haspopup`. */
const OPENS = '[aria-haspopup], [role=combobox]';

/** The unavailable control an event happened on, if it did. */
function unavailableAt(event: Event) {
  const marked = isElement(event.target) ? event.target.closest(UNAVAILABLE) : null;
  return marked?.matches(CONTROLS) ? marked : null;
}

/** Whether a key, pressed on a control, would use it. */
function uses(event: KeyboardEvent, control: Element) {
  return USING.has(event.key) || (OPENING.has(event.key) && control.matches(OPENS));
}

/** Drops a press on an unavailable control before the control hears it. */
function drop(event: Event) {
  const control = unavailableAt(event);
  if (!control || (isKey(event) && !uses(event, control))) {
    return;
  }
  if (event.type === 'click' || event.type === 'auxclick' || isKey(event)) {
    event.preventDefault();
  }
  event.stopPropagation();
}

/** Mount once per page, as MagiciansDashboardShell does. */
export function useMagiciansUnavailable() {
  // A select opens on a touch's `pointerup`.
  const heard = ['click', 'auxclick', 'pointerdown', 'pointerup', 'mousedown', 'keydown'] as const;
  onMounted(() => {
    for (const type of heard) {
      document.addEventListener(type, drop, true);
    }
  });
  onBeforeUnmount(() => {
    for (const type of heard) {
      document.removeEventListener(type, drop, true);
    }
  });
}

/**
 * Marks each of a row of tabs unavailable while it has a reason, as Nuxt UI's tabs take only the
 * look they get. The tabs' model keeps to the same reasons, as a move to a tab also chooses it.
 */
export function useMagiciansUnavailableTabs(
  row: Readonly<ShallowRef<ComponentPublicInstance | null>>,
  reasons: () => readonly (string | undefined)[],
) {
  watchPostEffect(() => {
    const said = reasons();
    const tabs = row.value?.$el.querySelectorAll('[role=tab]') ?? [];
    for (const [at, tab] of [...tabs].entries()) {
      tab.setAttribute('aria-disabled', String(said[at] !== undefined));
    }
  });
}
