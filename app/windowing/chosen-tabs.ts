/**
 * The tabs that a person chose together in one bar, as VS Code has it: Command with a click, or
 * Control off the Mac, adds a tab or takes it off, and Shift with a click takes every tab up to it.
 * A close, a move, a pin or a drag of one of them then acts on all. The tab that shows is always one
 * of them, so a tab outside them that comes in front ends the choice.
 */
import { shallowRef, watch } from 'vue';
import { onMac } from '../platform/on-mac.ts';
import type { Group } from './layout.ts';

/** How a click chooses: this tab too or no longer, every tab up to it, or this tab alone. */
export type HowChosen = 'toggle' | 'range' | 'only';

/** The tabs of a bar in their order, and the one that shows. */
export type Bar = Pick<Group, 'panels' | 'active'>;

/** The tabs chosen together, and the one that a range goes from. */
export interface ChosenTabs {
  panels: readonly string[];
  from?: string;
}

/** The choice with no tabs. */
export const NONE_CHOSEN: ChosenTabs = { panels: [] };

/** How a click or a key with these modifiers chooses a tab. */
export function howChosen({
  metaKey,
  ctrlKey,
  shiftKey,
}: Record<'metaKey' | 'ctrlKey' | 'shiftKey', boolean>): HowChosen {
  if (shiftKey) {
    return 'range';
  }
  return (onMac() ? metaKey : ctrlKey) ? 'toggle' : 'only';
}

/** The tabs of a bar that are chosen together, in the bar's order: none, or at least two. */
export function chosenIn({ panels, active }: Bar, chosen: ChosenTabs): string[] {
  const there = panels.filter((panel) => chosen.panels.includes(panel));
  return active !== null && there.length > 1 && there.includes(active) ? there : [];
}

/** The tabs that an action on `panel` acts on: all that are chosen, where it is one, or it alone. */
export function actedOn(bar: Bar, chosen: ChosenTabs, panel: string): string[] {
  const together = chosenIn(bar, chosen);
  return together.includes(panel) ? together : [panel];
}

/** The choice that a click on `panel` makes, and the tab to show with it. */
export function choosing(
  bar: Bar,
  chosen: ChosenTabs,
  panel: string,
  how: HowChosen,
): { chosen: ChosenTabs; show: string } {
  const { panels, active } = bar;
  const alone = { chosen: NONE_CHOSEN, show: panel };
  if (how === 'only' || active === null) {
    return alone;
  }
  const several = chosenIn(bar, chosen);
  if (how === 'range') {
    // The tab that a range began at can have closed since.
    const from = several.includes(chosen.from ?? '') ? chosen.from! : active;
    const [start, end] = [panels.indexOf(from), panels.indexOf(panel)].toSorted((a, b) => a - b);
    return { chosen: { panels: panels.slice(start, end! + 1), from }, show: panel };
  }
  const now = several.length > 0 ? several : [active];
  if (!now.includes(panel)) {
    return { chosen: { panels: [...now, panel], from: panel }, show: panel };
  }
  const left = now.filter((each) => each !== panel);
  if (left.length === 0) {
    return alone;
  }
  const show = panel === active ? left.at(-1)! : active;
  return { chosen: { panels: left, from: show }, show };
}

/** The choice of tabs of a window, whose bars `bars` gives. Only one bar has several at a time. */
export function useChosenTabs(bars: () => readonly Bar[]) {
  const chosen = shallowRef(NONE_CHOSEN);
  const barOf = (panel: string) => bars().find(({ panels }) => panels.includes(panel));
  /** The tab that shows in the bar with the chosen tabs. */
  const shows = () =>
    chosen.value.panels.map((panel) => barOf(panel)?.active).find((active) => active != null);
  watch(
    shows,
    (now) => {
      if (now === undefined || !chosen.value.panels.includes(now)) {
        chosen.value = NONE_CHOSEN;
      }
    },
    { flush: 'sync' },
  );
  function choose(panel: string, how: HowChosen) {
    const next = choosing(barOf(panel)!, chosen.value, panel, how);
    chosen.value = next.chosen;
    return next.show;
  }
  return {
    /** The tabs of a bar that are chosen together, in the bar's order: none, or at least two. */
    chosenIn: (bar: Bar) => chosenIn(bar, chosen.value),
    /** The tabs that an action on a tab acts on. */
    actedOn: (panel: string) => {
      const bar = barOf(panel);
      return bar ? actedOn(bar, chosen.value, panel) : [panel];
    },
    /** Chooses as a click does, and gives the tab to show. */
    choose,
  };
}
